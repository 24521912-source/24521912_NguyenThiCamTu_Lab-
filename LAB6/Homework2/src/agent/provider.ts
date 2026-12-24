import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';

/** Builds the live model from local environment variables. Returns null when they are not configured. */
export function loadProviderModel(env: NodeJS.ProcessEnv = process.env): { model: LanguageModel; id: string } | null {
  const { GEMINI_API_KEY: apiKey, GEMINI_MODEL: id } = env;
  if (!apiKey || !id || apiKey.startsWith('your-')) return null;
  return { model: createGoogleGenerativeAI({ apiKey })(id), id };
}
