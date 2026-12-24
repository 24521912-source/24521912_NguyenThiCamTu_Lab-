import type { LanguageModelV4, LanguageModelV4Content } from '@ai-sdk/provider';
import { auditReportSchema } from '@s3t/mcp-audit-server/mcp/contracts';

/**
 * Deterministic stand-in for a live model, used by the demo and the end-to-end tests. It scans, audits,
 * requests one patch per fixable violation and stops. The tools, approval and browser stay real.
 */
export function createScriptedModel(target: { url: string; source: string }): LanguageModelV4 {
  return {
    specificationVersion: 'v4',
    provider: 'scripted',
    modelId: 'deterministic-qa-script',
    supportedUrls: {},
    async doGenerate({ prompt }) {
      const parts = prompt.flatMap((message) => (typeof message.content === 'string' ? [] : [...message.content]));
      const calls = parts.filter((part) => part.type === 'tool-call');
      const audit = parts.find((part) => part.type === 'tool-result' && part.toolName === 'audit_wcag_route');
      const output = audit?.type === 'tool-result' && audit.output.type === 'json' ? auditReportSchema.parse(audit.output.value) : null;
      const fixable = output?.violations.filter((v) => v.elementId !== null && v.rule !== 'heading-order') ?? [];
      const next = fixable[calls.filter((call) => call.toolName === 'propose_a11y_patch').length];

      let request: [name: string, input: object] | null = null;
      if (calls.length === 0) request = ['scan_env_secrets', {}];
      else if (!calls.some((call) => call.toolName === 'audit_wcag_route')) request = ['audit_wcag_route', { url: target.url }];
      else if (next?.elementId) {
        const words = next.elementId.replaceAll(/[-_]+/g, ' ');
        request = ['propose_a11y_patch', { path: target.source, rule: next.rule, elementId: next.elementId, accessibleName: words[0]!.toUpperCase() + words.slice(1) }];
      }
      const content: LanguageModelV4Content[] = request
        ? [{ type: 'tool-call', toolCallId: `scripted-${calls.length + 1}`, toolName: request[0], input: JSON.stringify(request[1]) }]
        : [{ type: 'text', text: `Scripted run finished. Initial violations: ${output?.violationCount ?? 'unknown'}. Patches requested: ${fixable.length}.` }];
      return {
        content,
        finishReason: { unified: request ? 'tool-calls' : 'stop', raw: undefined },
        usage: { inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 0, text: 0, reasoning: 0 } },
        warnings: [],
      };
    },
    doStream: () => Promise.reject(new Error('The scripted model does not stream.')),
  };
}
