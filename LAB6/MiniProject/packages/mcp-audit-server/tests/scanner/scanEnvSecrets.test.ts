import { execFileSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { connectServer } from '../../src/mcp/client.ts';
import { READ_ONLY, secretReportSchema } from '../../src/mcp/contracts.ts';
import { scanEnvSecrets } from '../../src/tools/scanEnvSecrets.ts';
import { linkDir, tempProject, writeFiles } from '../helpers.ts';

// Synthetic values are assembled at runtime so that no secret-shaped text is committed.
const AWS = ['AKIA', 'Q7WZ3N5T9B1C4D6F'].join('');
const STRIPE = ['sk', 'test', 'f4k3f4k3f4k3f4k3f4k3'].join('_');
const PASSWORD = ['correct', 'horse', '42'].join('-');
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'pipe' });

const rulesByPath = (report: { findings: Array<{ path: string; line: number; rule: string }> }) =>
  report.findings.map((f) => `${f.path}:${f.line} ${f.rule}`).sort();

describe('scan_env_secrets', () => {
  it('detects credentials through the AST and patterns without returning any value', async () => {
    const root = await tempProject({
      'src/a.ts': `// first line\nexport const apiKey = process.env.KEY ?? '${PASSWORD}';\nconst o = { "db_password": \`${PASSWORD}\` };\no.authToken = '${PASSWORD}';\n`,
      'src/b.tsx': `export const B = () => <Widget accessKey="${PASSWORD}" />;\n`,
      'config/app.json': `{\n  "clientSecret": "${PASSWORD}",\n  "id": "${AWS}"\n}\n`,
      'docs/setup.md': `Use ${STRIPE}\nmongodb+srv://user:${PASSWORD}@db.test/app\n`,
      '.env.example': `API_TOKEN=${PASSWORD}\n`,
    });
    const report = secretReportSchema.parse(await scanEnvSecrets(root, '.'));
    expect(rulesByPath(report)).toEqual([
      '.env.example:1 credential-assignment',
      'config/app.json:2 credential-assignment',
      'config/app.json:3 aws-access-key-id',
      'docs/setup.md:1 stripe-secret-key',
      'docs/setup.md:2 connection-string-password',
      'src/a.ts:2 credential-assignment',
      'src/a.ts:3 credential-assignment',
      'src/a.ts:4 credential-assignment',
      'src/b.tsx:1 credential-assignment',
    ]);
    const output = JSON.stringify(report);
    for (const value of [AWS, STRIPE, PASSWORD]) {
      expect(output).not.toContain(value);
      expect(output).not.toContain(value.slice(0, 8));
    }
  });

  it('ignores placeholders, environment reads and unrelated names', async () => {
    const root = await tempProject({
      '.env.example': 'API_KEY=your-api-key-here-123\nTOKEN=<token>\nSECRET=${SECRET}\nPASSWORD=changeme123\n',
      'a.ts': "const token = process.env.TOKEN;\nconst tokenLabel = 'Access token 2026';\nconst password = 'short1';\nconst title = 'abcdefgh12345678901234';\n",
      'ci.yml': 'env:\n  token: ${{ secrets.GITHUB_TOKEN }}\n',
    });
    expect((await scanEnvSecrets(root, '.')).findings).toEqual([]);
  });

  it('reports environment files by Git state and never reads them', async () => {
    const root = await tempProject({ '.gitignore': '.env\n', '.env': `KEY=${AWS}\n`, '.env.local': `KEY=${AWS}\n`, 'app/.env.production': `KEY=${AWS}\n` });
    git(root, 'init', '-q');
    git(root, 'add', '--', 'app/.env.production');
    const report = await scanEnvSecrets(root, '.');
    expect(rulesByPath(report)).toEqual(['.env.local:1 env-file-unignored', 'app/.env.production:1 env-file-tracked']);
    expect(report.findings.find((f) => f.rule === 'env-file-tracked')?.severity).toBe('critical');
    expect(report.scannedFiles).toBe(0);
  });

  it('skips dependencies, binary, oversized and linked files, and writes nothing', async () => {
    const outside = await tempProject({ 'leak.ts': `const apiKey = '${PASSWORD}';` });
    const leak = `const apiKey = '${PASSWORD}';`;
    const root = await tempProject({ 'node_modules/p/i.js': leak, 'dist/o.js': leak, 'bin.ts': `\0${leak}`, 'big.ts': leak + ' '.repeat(300_000) });
    await linkDir(outside, path.join(root, 'linked'));
    const before = await readdir(root, { recursive: true });
    const report = await scanEnvSecrets(root, '.');
    expect(report).toMatchObject({ findingCount: 0, scannedFiles: 0, skippedSymlinks: 1, skippedOversized: 1 });
    expect(await readdir(root, { recursive: true })).toEqual(before);
    expect(await readFile(path.join(root, 'dist/o.js'), 'utf8')).toBe(leak);
    for (const target of ['node_modules/p', '../x', 'linked/leak.ts']) await expect(scanEnvSecrets(root, target)).rejects.toThrow();
  });

  it('is served over MCP as a read-only tool with structured output and recoverable errors', async () => {
    const root = await tempProject({ 'a.ts': `const apiKey = '${PASSWORD}';\n` });
    let stderr = '';
    const client = await connectServer({ root, onStderr: (text) => (stderr += text) });
    onTestFinished(() => client.close());
    const tool = (await client.listTools()).tools.find((t) => t.name === 'scan_env_secrets');
    expect(tool?.annotations).toMatchObject(READ_ONLY);
    const failed = await client.callTool({ name: 'scan_env_secrets', arguments: { path: '../..' } });
    expect(failed.isError).toBe(true);
    const ok = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(secretReportSchema.parse(ok.structuredContent).findingCount).toBe(1);
    expect(JSON.stringify(ok) + stderr).not.toContain(PASSWORD);
    await writeFiles(root, { 'a.ts': '' });
    const clean = await client.callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(clean.structuredContent).toMatchObject({ findingCount: 0 });
  });
});
