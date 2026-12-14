import type { LanguageModelV4, LanguageModelV4CallOptions, LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { auditSnapshot } from '../audit/accessibility.ts';

/**
 * Deterministic, offline stand-in for Gemini used when no API key is configured and in tests.
 * It follows a fixed inspect -> read -> propose -> request-approval script. It is NOT a live model.
 */
export function createScriptedQaModel(): LanguageModelV4 {
  let callId = 0;
  const usage = { inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 0, text: 0, reasoning: 0 } };
  const toolCall = (toolName: string, input: unknown): LanguageModelV4GenerateResult => ({
    content: [{ type: 'tool-call', toolCallId: `scripted-${++callId}`, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls', raw: 'scripted' },
    usage,
    warnings: [],
  });
  const finish = (text: string): LanguageModelV4GenerateResult => ({
    content: [{ type: 'text', text }],
    finishReason: { unified: 'stop', raw: 'scripted' },
    usage,
    warnings: [],
  });

  return {
    specificationVersion: 'v4',
    provider: 'scripted',
    modelId: 'deterministic-qa-script',
    supportedUrls: {},
    async doGenerate(options: LanguageModelV4CallOptions) {
      const userText = options.prompt.flatMap((m) => (m.role === 'user' ? m.content.map((p) => (p.type === 'text' ? p.text : '')) : [])).join('\n');
      const targetUrl = /https?:\/\/[^\s/]+\/\S*/.exec(userText)?.[0];
      if (!targetUrl) return finish('No target URL was given.');
      const called = new Set<string>();
      const outputs = new Map<string, unknown>();
      for (const message of options.prompt) {
        if (message.role === 'assistant') for (const p of message.content) if (p.type === 'tool-call') called.add(p.toolName);
        if (message.role === 'tool') {
          for (const p of message.content) {
            if (p.type === 'tool-result' && (p.output.type === 'text' || p.output.type === 'json')) outputs.set(p.toolName, p.output.value);
          }
        }
      }
      if (!called.has('browser_navigate')) return toolCall('browser_navigate', { url: targetUrl });
      if (!called.has('browser_snapshot')) return toolCall('browser_snapshot', {});
      const findings = auditSnapshot(String(outputs.get('browser_snapshot') ?? ''));
      if (!findings.some((f) => f.role === 'button')) return finish(`No unnamed buttons found (${findings.length} findings).`);
      if (!called.has('readFixtureFile')) return toolCall('readFixtureFile', { path: 'index.html' });
      if (!called.has('proposePatch')) {
        const html = String(outputs.get('readFixtureFile') ?? '');
        const tag = /<button\b(?![^>]*aria-label)[^>]*\bid="([a-z-]+)"[^>]*>(?=\s*<svg)/.exec(html);
        if (!tag?.[1]) return finish('Unnamed button found in the snapshot, but no icon-only button source was located.');
        const label = tag[1].replace(/-button$/, '').replace(/^./, (c) => c.toUpperCase());
        return toolCall('proposePatch', {
          path: 'index.html',
          find: tag[0],
          replace: `${tag[0].slice(0, -1)} aria-label="${label}">`,
          reason: `Icon-only button #${tag[1]} has no accessible name (snapshot ${findings[0]?.line ?? ''}).`,
          expectedChecks: [`browser_snapshot lists button "${label}"`, 'no missing-accessible-name findings remain'],
        });
      }
      if (!called.has('applyPatch')) {
        const proposal = outputs.get('proposePatch') as { proposalId?: string } | undefined;
        return toolCall('applyPatch', { proposalId: proposal?.proposalId ?? '' });
      }
      return finish('Patch requested; waiting for the human decision.');
    },
    async doStream() {
      throw new Error('The scripted model does not stream');
    },
  };
}
