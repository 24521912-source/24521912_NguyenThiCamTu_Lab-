import { randomUUID } from 'node:crypto';
import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4Content,
  LanguageModelV4FinishReason,
  LanguageModelV4GenerateResult,
  LanguageModelV4ToolResultOutput,
} from '@ai-sdk/provider';
import { UnsupportedFunctionalityError } from '@ai-sdk/provider';
import { FunctionCallingConfigMode, type Content, type GenerateContentParameters, type GenerateContentResponse, type GoogleGenAI, type Part } from '@google/genai';

/** The only part of the @google/genai client the adapter needs (lets tests inject a deterministic fake). */
export type GeminiModels = Pick<GoogleGenAI['models'], 'generateContent'>;

const FILTERED = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'LANGUAGE']);

function thoughtSignature(options: unknown): string | undefined {
  const google = (options as { google?: { thoughtSignature?: unknown } } | undefined)?.google;
  return typeof google?.thoughtSignature === 'string' ? google.thoughtSignature : undefined;
}

function toolResponse(output: LanguageModelV4ToolResultOutput): Record<string, unknown> {
  switch (output.type) {
    case 'text':
    case 'json':
      return { output: output.value };
    case 'error-text':
    case 'error-json':
      return { error: output.value };
    case 'execution-denied':
      return { error: `Execution denied${output.reason ? `: ${output.reason}` : ''}` };
    default:
      return { output: JSON.stringify(output) };
  }
}

/** Converts the AI SDK prompt to Gemini contents. Function calls keep their thought signatures. */
export function toGeminiRequest(options: LanguageModelV4CallOptions): { contents: Content[]; systemInstruction: string | undefined } {
  const system: string[] = [];
  const contents: Content[] = [];
  for (const message of options.prompt) {
    if (message.role === 'system') {
      system.push(message.content);
    } else if (message.role === 'user') {
      contents.push({ role: 'user', parts: message.content.flatMap((p): Part[] => (p.type === 'text' ? [{ text: p.text }] : [])) });
    } else if (message.role === 'assistant') {
      const parts: Part[] = [];
      for (const p of message.content) {
        if (p.type === 'text' && p.text) parts.push({ text: p.text });
        if (p.type === 'tool-call') {
          const signature = thoughtSignature(p.providerOptions);
          parts.push({
            functionCall: { id: p.toolCallId, name: p.toolName, args: (p.input ?? {}) as Record<string, unknown> },
            ...(signature ? { thoughtSignature: signature } : {}),
          });
        }
      }
      if (parts.length) contents.push({ role: 'model', parts });
    } else {
      const parts: Part[] = message.content.flatMap((p): Part[] =>
        p.type === 'tool-result' ? [{ functionResponse: { id: p.toolCallId, name: p.toolName, response: toolResponse(p.output) } }] : [],
      );
      if (parts.length) contents.push({ role: 'user', parts });
    }
  }
  return { contents, systemInstruction: system.length ? system.join('\n\n') : undefined };
}

export function fromGeminiResponse(response: GenerateContentResponse): LanguageModelV4GenerateResult {
  const candidate = response.candidates?.[0];
  const content: LanguageModelV4Content[] = [];
  for (const part of candidate?.content?.parts ?? []) {
    if (part.functionCall?.name) {
      content.push({
        type: 'tool-call',
        toolCallId: part.functionCall.id ?? randomUUID(),
        toolName: part.functionCall.name,
        input: JSON.stringify(part.functionCall.args ?? {}),
        ...(part.thoughtSignature ? { providerMetadata: { google: { thoughtSignature: part.thoughtSignature } } } : {}),
      });
    } else if (typeof part.text === 'string' && !part.thought) {
      content.push({ type: 'text', text: part.text });
    }
  }
  const raw = candidate?.finishReason ?? response.promptFeedback?.blockReason;
  let unified: LanguageModelV4FinishReason['unified'] = 'other';
  if (content.some((c) => c.type === 'tool-call')) unified = 'tool-calls';
  else if (response.promptFeedback?.blockReason || (raw && FILTERED.has(raw))) unified = 'content-filter';
  else if (raw === 'STOP') unified = 'stop';
  else if (raw === 'MAX_TOKENS') unified = 'length';
  const usage = response.usageMetadata;
  return {
    content,
    finishReason: { unified, raw },
    usage: {
      inputTokens: { total: usage?.promptTokenCount, noCache: undefined, cacheRead: usage?.cachedContentTokenCount, cacheWrite: undefined },
      outputTokens: { total: usage?.candidatesTokenCount, text: undefined, reasoning: usage?.thoughtsTokenCount },
    },
    warnings: [],
  };
}

/** AI SDK LanguageModelV4 backed by the official @google/genai SDK (server-side only). */
export function createGeminiModel(models: GeminiModels, modelId: string): LanguageModelV4 {
  return {
    specificationVersion: 'v4',
    provider: 'google.genai',
    modelId,
    supportedUrls: {},
    async doGenerate(options) {
      const { contents, systemInstruction } = toGeminiRequest(options);
      const functionDeclarations = (options.tools ?? []).flatMap((t) =>
        t.type === 'function' ? [{ name: t.name, description: t.description ?? '', parametersJsonSchema: t.inputSchema }] : [],
      );
      const choice = options.toolChoice;
      const request: GenerateContentParameters = {
        model: modelId,
        contents,
        config: {
          ...(systemInstruction ? { systemInstruction } : {}),
          ...(options.maxOutputTokens ? { maxOutputTokens: options.maxOutputTokens } : {}),
          ...(options.temperature !== undefined ? { temperature: options.temperature } : {}),
          ...(options.abortSignal ? { abortSignal: options.abortSignal } : {}),
          ...(functionDeclarations.length
            ? {
                tools: [{ functionDeclarations }],
                toolConfig: {
                  functionCallingConfig:
                    choice?.type === 'none'
                      ? { mode: FunctionCallingConfigMode.NONE }
                      : choice?.type === 'required'
                        ? { mode: FunctionCallingConfigMode.ANY }
                        : choice?.type === 'tool'
                          ? { mode: FunctionCallingConfigMode.ANY, allowedFunctionNames: [choice.toolName] }
                          : { mode: FunctionCallingConfigMode.AUTO },
                },
                // The ToolLoopAgent is the only tool runner; the SDK must not call tools itself.
                automaticFunctionCalling: { disable: true },
              }
            : {}),
        },
      };
      return fromGeminiResponse(await models.generateContent(request));
    },
    async doStream() {
      throw new UnsupportedFunctionalityError({ functionality: 'streaming (use ToolLoopAgent.generate)' });
    },
  };
}
