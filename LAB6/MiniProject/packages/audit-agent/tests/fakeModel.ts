import type { LanguageModelV4CallOptions, LanguageModelV4Content, LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { MockLanguageModelV4 } from 'ai/test';

let calls = 0;
export const toolCall = (toolName: string, input: unknown): LanguageModelV4Content => ({
  type: 'tool-call',
  toolCallId: `call-${++calls}`,
  toolName,
  input: JSON.stringify(input),
});

type Turn = LanguageModelV4Content[] | string;

/** Deterministic model: plays one turn per step and repeats the last one. No provider is contacted. */
export function fakeModel(turns: Array<Turn | (() => Turn)>, onCall?: (options: LanguageModelV4CallOptions) => void) {
  let index = 0;
  return new MockLanguageModelV4({
    doGenerate: async (options): Promise<LanguageModelV4GenerateResult> => {
      onCall?.(options);
      const next = turns[Math.min(index++, turns.length - 1)]!;
      const turn = typeof next === 'function' ? next() : next;
      const finish = typeof turn === 'string' ? 'stop' : 'tool-calls';
      return {
        content: typeof turn === 'string' ? [{ type: 'text', text: turn }] : turn,
        finishReason: { unified: finish, raw: finish },
        usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
        warnings: [],
      };
    },
  });
}
