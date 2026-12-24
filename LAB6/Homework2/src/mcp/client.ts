import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { getDefaultEnvironment, StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { PROTOCOL_VERSION } from './contracts.ts';

export interface ServerProcessOptions {
  root: string;
  allowedOrigins?: readonly string[];
  /** Enables patching. Only the approval host creates and keeps this key. */
  grantKey?: string;
  onStderr?: (text: string) => void;
}

export function serverEnvironment(options: ServerProcessOptions): Record<string, string> {
  // Only the SDK's safe default variables are inherited, so provider keys never reach the server.
  return {
    ...getDefaultEnvironment(),
    QA_PROJECT_ROOT: options.root,
    QA_ALLOWED_ORIGINS: (options.allowedOrigins ?? []).join(','),
    ...(options.grantKey ? { QA_GRANT_KEY: options.grantKey } : {}),
  };
}

/** The entry point next to this module: `.ts` when run from source, `.js` when run from `dist`. */
export const SERVER_ENTRY = path.join(import.meta.dirname, `../index${path.extname(import.meta.filename)}`);

/** Starts the real server as a child process and connects to it over STDIO. */
export async function connectServer(options: ServerProcessOptions): Promise<Client> {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER_ENTRY],
    env: serverEnvironment(options),
    stderr: 'pipe',
  });
  transport.stderr?.on('data', (chunk: Buffer) => options.onStderr?.(chunk.toString()));
  const client = new Client({ name: 'webdev-qa-host', version: '1.0.0' }, { versionNegotiation: { mode: { pin: PROTOCOL_VERSION } } });
  await client.connect(transport);
  return client;
}
