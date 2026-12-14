import { afterEach, describe, expect, it } from 'vitest';
import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runQaAgent } from '../../src/agent/qaAgent.ts';
import { DEFAULT_GEMINI_MODEL, loadGeminiConfig } from '../../src/config/env.ts';
import { PLAYWRIGHT_ALLOWLIST } from '../../src/config/policy.ts';
import { GuardedMcpClient } from '../../src/mcp/client.ts';
import { PatchService } from '../../src/patch/patch.ts';
import { createGeminiModel, fromGeminiResponse, toGeminiRequest } from '../../src/providers/gemini.ts';
import { fakePlaywrightServer } from '../helpers/fakeMcp.ts';

const response = (parts: object[], finishReason = 'STOP', extra: object = {}) =>
  ({ candidates: [{ content: { role: 'model', parts }, finishReason }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 }, ...extra }) as unknown as GenerateContentResponse;

describe('Gemini adapter conversion (deterministic, no network)', () => {
  it('maps prompt roles, tool calls with thought signatures and tool results', () => {
    const { contents, systemInstruction } = toGeminiRequest({
      prompt: [
        { role: 'system', content: 'rules' },
        { role: 'user', content: [{ type: 'text', text: 'audit' }] },
        { role: 'assistant', content: [{ type: 'tool-call', toolCallId: 'c1', toolName: 'browser_snapshot', input: {}, providerOptions: { google: { thoughtSignature: 'sig' } } }] },
        {
          role: 'tool',
          content: [
            { type: 'tool-result', toolCallId: 'c1', toolName: 'browser_snapshot', output: { type: 'text', value: '- button' } },
            { type: 'tool-result', toolCallId: 'c2', toolName: 'browser_navigate', output: { type: 'error-text', value: 'blocked' } },
            { type: 'tool-result', toolCallId: 'c3', toolName: 'applyPatch', output: { type: 'execution-denied', reason: 'human denied' } },
          ],
        },
      ],
    });
    expect(systemInstruction).toBe('rules');
    expect(contents).toEqual([
      { role: 'user', parts: [{ text: 'audit' }] },
      { role: 'model', parts: [{ functionCall: { id: 'c1', name: 'browser_snapshot', args: {} }, thoughtSignature: 'sig' }] },
      {
        role: 'user',
        parts: [
          { functionResponse: { id: 'c1', name: 'browser_snapshot', response: { output: '- button' } } },
          { functionResponse: { id: 'c2', name: 'browser_navigate', response: { error: 'blocked' } } },
          { functionResponse: { id: 'c3', name: 'applyPatch', response: { error: 'Execution denied: human denied' } } },
        ],
      },
    ]);
  });

  it('maps responses, finish reasons and usage', () => {
    const call = fromGeminiResponse(response([{ functionCall: { id: 'x', name: 'browser_snapshot', args: { depth: 3 } }, thoughtSignature: 'sig' }]));
    expect(call.finishReason.unified).toBe('tool-calls');
    expect(call.content).toEqual([{ type: 'tool-call', toolCallId: 'x', toolName: 'browser_snapshot', input: '{"depth":3}', providerMetadata: { google: { thoughtSignature: 'sig' } } }]);
    expect(call.usage.inputTokens.total).toBe(3);
    expect(fromGeminiResponse(response([{ text: 'thinking', thought: true }, { text: 'done' }])).content).toEqual([{ type: 'text', text: 'done' }]);
    expect(fromGeminiResponse(response([], 'SAFETY')).finishReason.unified).toBe('content-filter');
    expect(fromGeminiResponse(response([], 'MAX_TOKENS')).finishReason.unified).toBe('length');
    expect(fromGeminiResponse({ promptFeedback: { blockReason: 'SAFETY' } } as unknown as GenerateContentResponse).finishReason.unified).toBe('content-filter');
  });
});

describe('ToolLoopAgent driven by the Gemini adapter with a fake @google/genai client', () => {
  let root = '';
  afterEach(() => rm(root, { recursive: true, force: true }));

  it('sends host tools as function declarations, disables SDK auto-calling and round-trips results', async () => {
    root = await mkdtemp(join(tmpdir(), 'ex22-gemini-'));
    const requests: GenerateContentParameters[] = [];
    const replies = [
      response([{ functionCall: { id: 'g1', name: 'browser_snapshot', args: {} }, thoughtSignature: 'sig-1' }]),
      response([{ text: 'One unnamed button (ref e8).' }]),
    ];
    const models = {
      generateContent: async (request: GenerateContentParameters) => {
        requests.push(JSON.parse(JSON.stringify(request)) as GenerateContentParameters);
        const next = replies.shift();
        if (!next) throw new Error('no reply');
        return next;
      },
    };
    const fake = await fakePlaywrightServer('```yaml\n- button [ref=e8]\n```');
    const client = await GuardedMcpClient.connect({ name: 'playwright', transport: fake.clientTransport, allowlist: PLAYWRIGHT_ALLOWLIST, approvedOrigins: ['http://127.0.0.1:4173'] });
    try {
      const result = await runQaAgent({ model: createGeminiModel(models, 'test-model'), clients: [client], patches: new PatchService(root, []), prompt: 'audit', maxSteps: 5 });
      expect(result).toMatchObject({ stopReason: 'completed', steps: 2, text: 'One unnamed button (ref e8).' });
      const declared = (requests[0]?.config?.tools?.[0] as { functionDeclarations: Array<{ name: string }> }).functionDeclarations.map((d) => d.name);
      expect(declared).toEqual(expect.arrayContaining(['browser_snapshot', 'proposePatch', 'applyPatch']));
      expect(declared).not.toContain('browser_evaluate');
      expect(requests[0]?.config?.automaticFunctionCalling).toEqual({ disable: true });
      expect(requests[0]?.model).toBe('test-model');
      const second = JSON.stringify(requests[1]?.contents);
      expect(second).toContain('"thoughtSignature":"sig-1"');
      expect(second).toContain('"functionResponse":{"id":"g1","name":"browser_snapshot"');
    } finally {
      await client.close();
    }
  });
});

describe('loadGeminiConfig', () => {
  it('returns null without a real key and never invents one', () => {
    expect(loadGeminiConfig({})).toBeNull();
    expect(loadGeminiConfig({ GEMINI_API_KEY: 'your-gemini-api-key-here' })).toBeNull();
    expect(loadGeminiConfig({ GEMINI_API_KEY: 'k' })).toEqual({ apiKey: 'k', model: DEFAULT_GEMINI_MODEL });
    expect(loadGeminiConfig({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'other' })?.model).toBe('other');
  });
});
