import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as z from 'zod/v4';
import { DEFAULT_LIMITS, resolveInside, toSafeRelative, walk, type WalkLimits } from './fsGuard.ts';

/**
 * Secret patterns. Matches are reported by rule ID and location only; the matched text is
 * never returned, logged or stored.
 */
const SECRET_RULES = [
  { id: 'aws-access-key-id', pattern: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'stripe-secret-key', pattern: /\bsk_(?:live|test)_[0-9A-Za-z]{16,}\b/g },
  { id: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { id: 'private-key-block', pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g },
  {
    id: 'hardcoded-credential',
    pattern: /\b(?:api[_-]?key|secret|token|password|passwd)\b["']?\s*[:=]\s*["'`][^"'`\s]{12,}["'`]/gi,
  },
  { id: 'obsolete-heroku-url', pattern: /\bhttps?:\/\/[a-z0-9-]+\.herokuapp\.com\b/gi },
] as const;

/** Only source/config text is content-scanned. Env files, keys and certificates never are. */
const SCANNED_EXTENSIONS = new Set(['.cjs', '.html', '.js', '.json', '.jsx', '.mjs', '.ts', '.tsx', '.yaml', '.yml']);
const ENV_FILE = /^\.env(?:\..+)?$/;
const ENV_TEMPLATE = /^\.env\.(?:example|sample|template|dist)$/;

export const envLeakReportSchema = z.object({
  scannedPath: z.string().describe('Scanned path, relative to the audit root'),
  scannedFiles: z.number().int().nonnegative(),
  findings: z
    .array(
      z.object({
        file: z.string(),
        line: z.number().int().positive(),
        column: z.number().int().positive(),
        ruleId: z.enum(SECRET_RULES.map((rule) => rule.id)),
      }),
    )
    .describe('Redacted findings: location and rule only, never the matched value'),
  envFiles: z
    .array(z.object({ file: z.string(), gitignored: z.boolean() }))
    .describe('Environment files found by name; their contents are never read'),
  skippedSymlinks: z.number().int().nonnegative(),
  skippedOversized: z.number().int().nonnegative(),
  truncated: z.boolean().describe('True when a file-count or depth limit stopped the scan'),
  clean: z.boolean().describe('True when there are no findings and no un-ignored env files'),
});

export type EnvLeakReport = z.infer<typeof envLeakReportSchema>;
type Finding = EnvLeakReport['findings'][number];

function globToRegExp(glob: string): RegExp {
  const source = glob
    .split('**')
    .map((part) => part.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]'))
    .join('.*');
  return new RegExp(`^${source}$`);
}

/**
 * Documented heuristic, not a full gitignore engine: reads `.gitignore` files from the audit
 * root down to the env file's folder, supports `*`, `**`, `?`, leading `/` and `!` negation,
 * and lets the last matching rule win. Folder-only rules (trailing `/`) are ignored.
 */
async function isGitignored(rootReal: string, fileAbsolute: string): Promise<boolean> {
  const relativeDirs = toSafeRelative(rootReal, path.dirname(fileAbsolute));
  const dirs = ['.', ...(relativeDirs === '.' ? [] : relativeDirs.split('/').map((_, i, all) => all.slice(0, i + 1).join('/')))];
  let ignored = false;
  for (const dir of dirs) {
    let content: string;
    try {
      content = await readFile(path.join(rootReal, dir, '.gitignore'), 'utf8');
    } catch {
      continue;
    }
    const relativeToDir = toSafeRelative(path.join(rootReal, dir), fileAbsolute);
    for (const raw of content.split(/\r?\n/)) {
      let rule = raw.trim();
      if (!rule || rule.startsWith('#') || rule.endsWith('/')) continue;
      const negated = rule.startsWith('!');
      if (negated) rule = rule.slice(1);
      const anchored = rule.includes('/');
      rule = rule.replace(/^\//, '');
      const subject = anchored ? relativeToDir : path.posix.basename(relativeToDir);
      if (globToRegExp(rule).test(subject)) ignored = !negated;
    }
  }
  return ignored;
}

function scanText(text: string, file: string): Finding[] {
  const findings: Finding[] = [];
  text.split(/\r?\n/).forEach((lineText, index) => {
    for (const rule of SECRET_RULES) {
      for (const match of lineText.matchAll(rule.pattern)) {
        findings.push({ file, line: index + 1, column: match.index + 1, ruleId: rule.id });
      }
    }
  });
  return findings;
}

/** Read-only scan for hardcoded secrets, obsolete Heroku URLs and un-ignored env files. */
export async function checkEnvLeaks(
  rootReal: string,
  relativeDir: string,
  limits: WalkLimits = DEFAULT_LIMITS,
): Promise<EnvLeakReport> {
  const start = await resolveInside(rootReal, relativeDir);
  const walked = await walk(rootReal, start, limits);
  const findings: Finding[] = [];
  const envFiles: EnvLeakReport['envFiles'] = [];
  let scannedFiles = 0;

  for (const file of walked.files) {
    if (ENV_FILE.test(file.name)) {
      if (!ENV_TEMPLATE.test(file.name)) {
        envFiles.push({ file: file.relative, gitignored: await isGitignored(rootReal, file.absolute) });
      }
      continue;
    }
    if (!SCANNED_EXTENSIONS.has(path.extname(file.name).toLowerCase())) continue;
    const text = await readFile(file.absolute, 'utf8');
    if (text.includes('\0')) continue;
    scannedFiles += 1;
    findings.push(...scanText(text, file.relative));
  }

  return {
    scannedPath: toSafeRelative(rootReal, start),
    scannedFiles,
    findings,
    envFiles,
    skippedSymlinks: walked.skippedSymlinks,
    skippedOversized: walked.skippedOversized,
    truncated: walked.truncated,
    clean: findings.length === 0 && envFiles.every((env) => env.gitignored),
  };
}
