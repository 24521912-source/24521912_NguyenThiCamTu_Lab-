import { McpServer } from '@modelcontextprotocol/server';
import { isStepCount, ToolLoopAgent } from 'ai';
import { chromium } from 'playwright';
import { describe, expect, it } from 'vitest';
import { SERVER_INFO } from '../src/mcp/contracts.ts';

// Guards the compatibility table in Project_rules.md against silent dependency drift.
describe('installed SDK contract', () => {
  it('exposes the v2 registerTool API and not the removed v1 server.tool()', () => {
    const server = new McpServer(SERVER_INFO);
    expect(server.registerTool).toBeTypeOf('function');
    expect('tool' in server).toBe(false);
  });

  it('exposes ToolLoopAgent and isStepCount', async () => {
    expect(ToolLoopAgent).toBeTypeOf('function');
    expect(await isStepCount(15)({ steps: Array.from({ length: 14 }) as never })).toBe(false);
    expect(await isStepCount(15)({ steps: Array.from({ length: 15 }) as never })).toBe(true);
  });

  it('exposes the Playwright browser launcher', () => {
    expect(chromium.launch).toBeTypeOf('function');
  });
});
