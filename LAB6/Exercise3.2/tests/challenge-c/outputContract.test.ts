import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport, type McpServer } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  auditWcagRoute,
  createMismatchedWcagRouteServer,
  createWcagRouteServer,
  UnknownRouteError,
  wcagRouteReportSchema,
} from '../../src/challenge-c/outputContract.ts';

const clients: Client[] = [];

async function connect(server: McpServer): Promise<Client> {
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'contract-test', version: '1.0.0' });
  await client.connect(clientTransport);
  clients.push(client);
  return client;
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

describe('auditWcagRoute', () => {
  it('returns a schema-valid report for known routes', () => {
    expect(wcagRouteReportSchema.parse(auditWcagRoute('/feed')).findings).toHaveLength(2);
    expect(auditWcagRoute('/profile')).toEqual({ route: '/profile', passed: true, findings: [] });
  });

  it('rejects unknown and prototype-key routes', () => {
    expect(() => auditWcagRoute('/missing')).toThrow(UnknownRouteError);
    expect(() => auditWcagRoute('constructor')).toThrow(UnknownRouteError);
  });
});

describe('audit_wcag_route contract (real v2 SDK over InMemoryTransport)', () => {
  it('declares an output schema', async () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const client = await connect(createWcagRouteServer());
    const { tools } = await client.listTools();

    expect(tools).toHaveLength(1);
    expect(tools[0]?.outputSchema?.properties).toHaveProperty('findings');
    expect(tools[0]?.outputSchema?.required).toEqual(expect.arrayContaining(['route', 'passed', 'findings']));
  });

  it('returns structuredContent that matches the declared schema', async () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const client = await connect(createWcagRouteServer());
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { route: '/feed' } });

    expect(result.isError).toBeFalsy();
    const report = wcagRouteReportSchema.parse(result.structuredContent);
    expect(report.passed).toBe(false);
    expect(result.content).toEqual([{ type: 'text', text: JSON.stringify(report) }]);
  });

  it('keeps expected failures recoverable and distinguishable from success', async () => {
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const client = await connect(createWcagRouteServer());
    const failed = await client.callTool({ name: 'audit_wcag_route', arguments: { route: '/missing' } });

    expect(failed.isError).toBe(true);
    expect(failed.structuredContent).toBeUndefined();
    expect(failed.content).toEqual([{ type: 'text', text: expect.stringMatching(/^audit_wcag_route failed: Unknown route/) }]);

    const followUp = await client.callTool({ name: 'audit_wcag_route', arguments: { route: '/profile' } });
    expect(followUp.isError).toBeFalsy();
  });

  it('detects the planted text-only response as an output contract violation', async () => {
    const client = await connect(createMismatchedWcagRouteServer());
    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { route: '/feed' } });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toBeUndefined();
    expect(result.content).toEqual([
      { type: 'text', text: expect.stringContaining('has an output schema but no structured content was provided') },
    ]);
  });
});
