import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { LIMITS } from '../config/limits.ts';
import { checkToolCall, PolicyViolation, truncate, type ToolAllowlist } from '../security/policy.ts';

export interface GuardedMcpOptions {
  name: string;
  transport: Transport;
  allowlist: ToolAllowlist;
  approvedOrigins: readonly string[];
  toolTimeoutMs?: number;
  maxOutputChars?: number;
}

export class McpToolError extends Error {
  override name = 'McpToolError';
}

/**
 * MCP client wrapper that only exposes allowlisted tools the server actually advertises,
 * validates every argument on the host, bounds time and output size, and treats output as data.
 */
export class GuardedMcpClient {
  readonly name: string;
  readonly advertised: readonly Tool[];
  readonly allowed: readonly string[];
  private readonly client: Client;
  private readonly options: GuardedMcpOptions;

  private constructor(client: Client, advertised: readonly Tool[], allowed: readonly string[], options: GuardedMcpOptions) {
    this.name = options.name;
    this.client = client;
    this.advertised = advertised;
    this.allowed = allowed;
    this.options = options;
  }

  static async connect(options: GuardedMcpOptions): Promise<GuardedMcpClient> {
    const client = new Client({ name: `lab6-ex22-qa-${options.name}`, version: '1.0.0' });
    try {
      await client.connect(options.transport, { timeout: options.toolTimeoutMs ?? LIMITS.toolTimeoutMs });
      const { tools } = await client.listTools();
      const allowed = tools.map((t) => t.name).filter((n) => Object.hasOwn(options.allowlist, n));
      return new GuardedMcpClient(client, tools, allowed, options);
    } catch (error) {
      await client.close().catch(() => {});
      throw error;
    }
  }

  async call(toolName: string, args: unknown, signal?: AbortSignal): Promise<string> {
    if (!this.allowed.includes(toolName)) {
      throw new PolicyViolation(`Tool is not available on ${this.name}: ${toolName}`);
    }
    const checked = checkToolCall(this.options.allowlist, this.options.approvedOrigins, toolName, args);
    const timeout = this.options.toolTimeoutMs ?? LIMITS.toolTimeoutMs;
    const result = await this.client.callTool({ name: toolName, arguments: checked }, undefined, {
      timeout,
      maxTotalTimeout: timeout,
      ...(signal ? { signal } : {}),
    });
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content
      .map((part: { type?: unknown; text?: unknown }) =>
        part.type === 'text' && typeof part.text === 'string' ? part.text : `[omitted ${String(part.type)} content]`,
      )
      .join('\n');
    const bounded = truncate(text, this.options.maxOutputChars ?? LIMITS.maxToolOutputChars);
    if (result.isError) throw new McpToolError(`${toolName} failed: ${bounded}`);
    return bounded;
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}
