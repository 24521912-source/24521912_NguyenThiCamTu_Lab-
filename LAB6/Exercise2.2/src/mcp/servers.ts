import { join } from 'node:path';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { EXERCISE_ROOT } from '../fixture/workspace.ts';

const PLAYWRIGHT_CLI = join(EXERCISE_ROOT, 'node_modules', '@playwright', 'mcp', 'cli.js');
const DEVTOOLS_CLI = join(EXERCISE_ROOT, 'node_modules', 'chrome-devtools-mcp', 'out', 'Default', 'gen', 'src', 'bin', 'chrome-devtools-mcp.js');

/** Minimal environment for MCP subprocesses: no API keys or other secrets are inherited. */
export function childEnv(): Record<string, string> {
  const keep = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'USERPROFILE', 'HOME', 'LOCALAPPDATA', 'APPDATA', 'PROGRAMFILES', 'ProgramFiles', 'ProgramFiles(x86)'];
  const env: Record<string, string> = { CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS: '1' };
  for (const key of keep) {
    const value = process.env[key];
    if (value !== undefined) env[key] = value;
  }
  return env;
}

/** Arguments for the real Playwright MCP server: headless, in-memory profile, local origin only. */
export function playwrightArgs(origin: string, extra: readonly string[] = []): string[] {
  return [
    PLAYWRIGHT_CLI,
    '--headless',
    '--isolated',
    '--browser', 'chrome',
    '--allowed-origins', origin,
    '--block-service-workers',
    '--output-dir', join(EXERCISE_ROOT, '.qa-work', 'playwright'),
    ...extra,
  ];
}

export function playwrightStdio(origin: string): StdioClientTransport {
  return new StdioClientTransport({ command: process.execPath, args: playwrightArgs(origin), env: childEnv(), stderr: 'ignore' });
}

/** Real Chrome DevTools MCP server: headless, temporary profile, no JS evaluation, no CrUX or usage upload. */
export function devtoolsStdio(origin: string): StdioClientTransport {
  return new StdioClientTransport({
    command: process.execPath,
    args: [
      DEVTOOLS_CLI,
      '--headless',
      '--isolated',
      '--usageStatistics=false',
      '--performanceCrux=false',
      '--javascriptEvaluation=false',
      '--fileNavigations=false',
      `--allowedUrlPattern=${origin}/*`,
      '--workspace', join(EXERCISE_ROOT, '.qa-work', 'devtools'),
    ],
    env: childEnv(),
    stderr: 'ignore',
  });
}
