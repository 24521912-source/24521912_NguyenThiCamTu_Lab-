import { McpServer } from '@modelcontextprotocol/server';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { SERVER_INFO } from '../src/mcp/contracts.ts';

// The lecture uses the v1 names, so a silent downgrade must fail here.
describe('installed SDK contract', () => {
  it('exposes the v2 registerTool API and not the removed v1 server.tool()', () => {
    const server = new McpServer(SERVER_INFO);
    expect(server.registerTool).toBeTypeOf('function');
    expect('tool' in server).toBe(false);
  });

  it('exposes the Playwright browser launcher', () => {
    expect(chromium.launch).toBeTypeOf('function');
  });
});
