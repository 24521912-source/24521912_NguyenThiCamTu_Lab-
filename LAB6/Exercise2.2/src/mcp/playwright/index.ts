import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { auditSnapshot, type A11yFinding } from '../../audit/accessibility.ts';
import { PLAYWRIGHT_ALLOWLIST } from '../../config/policy.ts';
import { GuardedMcpClient } from '../client.ts';
import { playwrightStdio } from '../servers.ts';

export function connectPlaywright(origin: string, transport: Transport = playwrightStdio(origin)): Promise<GuardedMcpClient> {
  return GuardedMcpClient.connect({ name: 'playwright', transport, allowlist: PLAYWRIGHT_ALLOWLIST, approvedOrigins: [origin] });
}

export interface A11yEvidence {
  url: string;
  snapshot: string;
  findings: A11yFinding[];
}

/** Navigates to an approved URL and audits the browser_snapshot accessibility tree. */
export async function collectA11yEvidence(client: GuardedMcpClient, url: string, signal?: AbortSignal): Promise<A11yEvidence> {
  await client.call('browser_navigate', { url }, signal);
  const snapshot = await client.call('browser_snapshot', {}, signal);
  return { url, snapshot, findings: auditSnapshot(snapshot) };
}
