/** Default model named in the official @google/genai 3.9 README. Override with GEMINI_MODEL. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

/** Reads Gemini settings from the server-side environment. Returns null when no real key is set. */
export function loadGeminiConfig(env: NodeJS.ProcessEnv = process.env): GeminiConfig | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith('your-')) return null;
  return { apiKey, model: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL };
}

/** Explicitly configured Streamable HTTP MCP endpoints (comma-separated MCP_HTTP_ENDPOINTS). */
export function loadMcpHttpEndpoints(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.MCP_HTTP_ENDPOINTS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => new URL(s).href);
}
