import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type * as z from 'zod';
import type { secretFindingSchema, secretReportSchema } from '../mcp/contracts.ts';
import { isScript, scanAst } from '../scanner/astScan.ts';
import { gitEnvStatus, type GitStatus } from '../scanner/gitEnvStatus.ts';
import { isHardcodedCredential, TOKEN_RULES } from '../scanner/patterns.ts';
import { redact } from '../scanner/redaction.ts';
import { EXCLUDED_DIRS, resolveInside, ToolFailure, toSafeRelative, walk } from '../security/projectRoot.ts';

type SecretReport = z.infer<typeof secretReportSchema>;
type Finding = z.infer<typeof secretFindingSchema>;

const MAX_FINDINGS = 200;
const ENV_FILE = /^\.env(?:rc|\..+)?$/i;
const ENV_TEMPLATE = /^\.env\.(?:example|sample|template|dist)$/i;
const CONFIG_EXTENSIONS = new Set(['.conf', '.ini', '.json', '.properties', '.toml', '.yaml', '.yml']);
const TEXT_EXTENSIONS = new Set(['.html', '.md', '.sh', '.txt', '.xml']);
const CONFIG_LINE = /^\s*(?:export\s+|-\s+)?["']?([\w.-]+)["']?\s*[:=]\s*["']?([^"'\s,]+)/;

const ENV_FINDINGS: Record<Exclude<GitStatus, 'ignored'>, Pick<Finding, 'severity' | 'explanation'>> = {
  tracked: { severity: 'critical', explanation: 'Git tracks this environment file. Untrack it and rotate its values.' },
  unignored: { severity: 'high', explanation: 'Git does not ignore this environment file, so it can be committed by accident.' },
  unknown: { severity: 'medium', explanation: 'Git could not report whether this environment file is tracked or ignored.' },
};

function scanText(file: string, text: string): Finding[] {
  const findings: Finding[] = [];
  const isConfig = ENV_TEMPLATE.test(path.basename(file)) || CONFIG_EXTENSIONS.has(path.extname(file).toLowerCase());
  const linesWithToken = new Set<number>();
  text.split(/\r?\n/).forEach((content, index) => {
    const line = index + 1;
    for (const rule of TOKEN_RULES) {
      for (const [value] of content.matchAll(rule.pattern)) {
        linesWithToken.add(line);
        findings.push({
          path: file,
          line,
          category: rule.id === 'obsolete-heroku-url' ? 'obsolete-url' : 'exposed-token',
          rule: rule.id,
          severity: rule.severity,
          evidence: redact(rule.id, value),
          explanation: 'The text matches a known credential or forbidden URL format.',
        });
      }
    }
    const [, name = '', value = ''] = (isConfig && CONFIG_LINE.exec(content)) || [];
    if (!linesWithToken.has(line) && isHardcodedCredential(name, value)) findings.push(credential(file, line, name, value));
  });
  if (isScript(file)) {
    for (const hit of scanAst(file, text)) {
      if (!linesWithToken.has(hit.line)) findings.push(credential(file, hit.line, hit.name, hit.value));
    }
  }
  return findings;
}

function credential(file: string, line: number, name: string, value: string): Finding {
  return {
    path: file,
    line,
    category: 'hardcoded-credential',
    rule: 'credential-assignment',
    severity: 'high',
    evidence: redact(name, value),
    explanation: 'A literal value is assigned to a credential-like name. Read it from the environment instead.',
  };
}

/** Read-only scan for hardcoded credentials and environment files that Git does not ignore. */
export async function scanEnvSecrets(root: string, relativePath: string): Promise<SecretReport> {
  const start = await resolveInside(root, relativePath);
  const scannedPath = toSafeRelative(root, start);
  if (scannedPath.split('/').some((segment) => EXCLUDED_DIRS.has(segment.toLowerCase()))) {
    throw new ToolFailure('Dependency, build and Git folders are not scanned.');
  }
  const walked = await walk(root, start);
  const findings: Finding[] = [];
  const envFiles: string[] = [];
  let scannedFiles = 0;

  for (const file of walked.files) {
    const isTemplate = ENV_TEMPLATE.test(file.name);
    if (ENV_FILE.test(file.name) && !isTemplate) {
      envFiles.push(file.relative);
      continue;
    }
    const extension = path.extname(file.name).toLowerCase();
    if (!isTemplate && !isScript(file.name) && !CONFIG_EXTENSIONS.has(extension) && !TEXT_EXTENSIONS.has(extension)) continue;
    const text = await readFile(file.absolute, 'utf8');
    if (text.includes('\0')) continue;
    scannedFiles += 1;
    findings.push(...scanText(file.relative, text));
  }
  for (const [file, status] of await gitEnvStatus(root, envFiles)) {
    if (status === 'ignored') continue;
    findings.push({ path: file, line: 1, category: 'env-file-exposure', rule: `env-file-${status}`, evidence: `Git status: ${status}`, ...ENV_FINDINGS[status] });
  }

  return {
    scannedPath,
    scannedFiles,
    findingCount: findings.length,
    findings: findings.slice(0, MAX_FINDINGS),
    skippedSymlinks: walked.skippedSymlinks,
    skippedOversized: walked.skippedOversized,
    truncated: walked.truncated || findings.length > MAX_FINDINGS,
    note: 'Heuristic result of the implemented checks. Zero findings do not prove that no credential exists. Environment file contents are never read.',
  };
}
