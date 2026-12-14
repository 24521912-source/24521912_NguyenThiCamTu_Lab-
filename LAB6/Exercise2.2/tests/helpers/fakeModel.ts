import { MockLanguageModelV4 } from 'ai/test';
import type { LanguageModelV4CallOptions, LanguageModelV4Content, LanguageModelV4GenerateResult } from '@ai-sdk/provider';

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 1, text: 1, reasoning: 0 },
};

let counter = 0;
export const call = (toolName: string, input: unknown): LanguageModelV4Content => ({
  type: 'tool-call',
  toolCallId: `call-${++counter}`,
  toolName,
  input: JSON.stringify(input),
});

export function turn(content: LanguageModelV4Content[], finish: 'tool-calls' | 'stop' | 'content-filter' = 'tool-calls'): LanguageModelV4GenerateResult {
  return { content, finishReason: { unified: finish, raw: finish }, usage, warnings: [] };
}

export const text = (value: string, finish: 'stop' | 'content-filter' = 'stop') => turn([{ type: 'text', text: value }], finish);

/** Deterministic scripted model: returns the next scripted turn on each call (the last one repeats). */
export function scriptedModel(turns: Array<LanguageModelV4GenerateResult | ((options: LanguageModelV4CallOptions) => Promise<LanguageModelV4GenerateResult>)>) {
  let index = 0;
  return new MockLanguageModelV4({
    doGenerate: async (options) => {
      const next = turns[Math.min(index++, turns.length - 1)];
      if (!next) throw new Error('empty script');
      return typeof next === 'function' ? next(options) : next;
    },
  });
}
