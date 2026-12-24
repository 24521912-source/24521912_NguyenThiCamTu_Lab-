import type { Client } from '@modelcontextprotocol/client';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createAgent } from '../src/agent/createAgent.ts';
import { createMcpTools } from '../src/agent/mcpTools.ts';
import { loadProviderModel } from '../src/agent/provider.ts';
import { StepBudget } from '../src/agent/stepBudget.ts';
import { connectServer } from '@s3t/mcp-audit-server/mcp/client';
import { tempProject } from '../../mcp-audit-server/tests/helpers.ts';
import { fakeModel, toolCall } from './fakeModel.ts';

describe('MCP tools for the agent', () => {
  it('runs a read-only tool from the real server without any approval', async () => {
    const client = await connectServer({ root: await tempProject({ 'a.ts': 'export {};\n' }) });
    onTestFinished(() => client.close());
    const executeApproved = vi.fn();
    const tools = await createMcpTools(client, executeApproved);
    expect(Object.keys(tools).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);

    const result = await createAgent(fakeModel([[toolCall('scan_env_secrets', {})], 'done']), tools, new StepBudget()).generate({ prompt: 'scan' });
    expect(result.text).toBe('done');
    expect(result.content.some((part) => part.type === 'tool-approval-request')).toBe(false);
    expect(result.steps[0]?.toolResults[0]?.output).toMatchObject({ scannedFiles: 1, findingCount: 0 });
    expect(executeApproved).not.toHaveBeenCalled();
  });

  it('hides extra server tools and rejects missing or mislabelled ones', async () => {
    const tool = (name: string, readOnlyHint: boolean) => ({ name, inputSchema: { type: 'object' }, annotations: { readOnlyHint } });
    const server = (...tools: object[]) => ({ listTools: async () => ({ tools }) }) as unknown as Client;
    const valid = [tool('scan_env_secrets', true), tool('audit_wcag_route', true), tool('propose_a11y_patch', false)];
    expect(Object.keys(await createMcpTools(server(...valid, tool('run_shell', true)), vi.fn()))).not.toContain('run_shell');
    await expect(createMcpTools(server(valid[0]!, valid[1]!), vi.fn())).rejects.toThrow('does not provide');
    await expect(createMcpTools(server(valid[0]!, valid[1]!, tool('propose_a11y_patch', true)), vi.fn())).rejects.toThrow('annotation');
  });

  it('needs an explicit local provider configuration', () => {
    expect(loadProviderModel({})).toBeNull();
    expect(loadProviderModel({ GEMINI_API_KEY: 'your-gemini-api-key', GEMINI_MODEL: 'm' })).toBeNull();
    expect(loadProviderModel({ GEMINI_API_KEY: 'local-test-value', GEMINI_MODEL: 'm' })?.id).toBe('m');
  });
});
