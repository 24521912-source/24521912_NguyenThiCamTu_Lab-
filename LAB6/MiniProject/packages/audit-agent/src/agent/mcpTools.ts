import type { Client } from '@modelcontextprotocol/client';
import { dynamicTool, jsonSchema, type ToolSet } from 'ai';

export const MUTATING_TOOL = 'propose_a11y_patch';
const EXPECTED_TOOLS = ['scan_env_secrets', 'audit_wcag_route', MUTATING_TOOL];

/** Calls an MCP tool and returns its structured result. An `isError` result becomes an exception. */
export async function callMcpTool(client: Client, name: string, input: unknown, _meta?: Record<string, unknown>): Promise<unknown> {
  const result = await client.callTool({ name, arguments: input as Record<string, unknown>, ...(_meta ? { _meta } : {}) });
  if (result.isError || !result.structuredContent) {
    const [content] = result.content;
    throw new Error(content?.type === 'text' ? content.text : `${name} failed.`);
  }
  return result.structuredContent;
}

/** Runs an approved patch call. The approval host provides it, because only the host holds the grant. */
export type ExecuteApproved = (toolCallId: string, input: unknown) => Promise<unknown>;

/** Exposes the three discovered MCP tools to the agent, and nothing else the server may offer. */
export async function createMcpTools(client: Client, executeApproved: ExecuteApproved): Promise<ToolSet> {
  const { tools } = await client.listTools();
  return Object.fromEntries(
    EXPECTED_TOOLS.map((name) => {
      const definition = tools.find((tool) => tool.name === name);
      if (!definition) throw new Error(`The MCP server does not provide ${name}.`);
      if (definition.annotations?.readOnlyHint !== (name !== MUTATING_TOOL)) throw new Error(`${name} has an unexpected permission annotation.`);
      return [
        name,
        dynamicTool({
          description: definition.description ?? '',
          inputSchema: jsonSchema(definition.inputSchema as Parameters<typeof jsonSchema>[0]),
          execute: (input, { toolCallId }) => (name === MUTATING_TOOL ? executeApproved(toolCallId, input) : callMcpTool(client, name, input)),
        }),
      ];
    }),
  );
}
