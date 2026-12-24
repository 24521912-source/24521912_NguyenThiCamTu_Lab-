import type { CallToolResult } from '@modelcontextprotocol/server';
import { ToolFailure } from '../security/projectRoot.ts';

/** Runs a handler and maps it to a structured success or a recoverable `isError` result. */
export async function toolResult(tool: string, run: () => Promise<Record<string, unknown>>): Promise<CallToolResult> {
  try {
    const report = await run();
    console.error(`[INFO] ${tool}: ok`);
    return { content: [{ type: 'text', text: JSON.stringify(report, null, 2) }], structuredContent: report };
  } catch (error) {
    // Unexpected errors may quote paths or file contents, so only ToolFailure messages reach the client.
    const message = error instanceof ToolFailure ? error.message : 'Unexpected server error.';
    console.error(`[WARN] ${tool}: ${message}`);
    return { isError: true, content: [{ type: 'text', text: `${tool} failed: ${message}` }] };
  }
}
