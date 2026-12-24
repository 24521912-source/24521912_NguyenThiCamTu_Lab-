/**
 * The part of the experimental WebMCP API that this app uses, checked against Chrome 159 and
 * https://developer.chrome.com/docs/ai/webmcp/imperative-api.
 */
export interface BrowserTool {
  name: string;
  title: string;
  description: string;
  inputSchema: object;
  annotations: { readOnlyHint: boolean; consequentialHint: boolean; untrustedContentHint: boolean };
  execute: (input: unknown, client?: ToolClient) => Promise<object>;
}

export interface ToolClient {
  signal?: AbortSignal;
  /**
   * Named in the lecture and in earlier drafts. Chrome 159 does not provide it, so the app always
   * asks in its own dialog and only runs that dialog through this method when it exists.
   */
  requestUserInteraction?: <T>(callback: () => Promise<T>) => Promise<T>;
}

interface ModelContext {
  registerTool: (tool: BrowserTool, options: { signal: AbortSignal }) => Promise<void> | void;
}

/** Undefined in every browser without WebMCP. The app works the same way without it. */
export const getModelContext = () => (document as Document & { modelContext?: ModelContext }).modelContext;
