import { z } from './zod.ts';

// Express serves the built page, so production uses the same origin. Vite is a separate origin.
export const API = import.meta.env.DEV ? 'http://127.0.0.1:4640/api' : '/api';

export interface Session {
  token: string;
  id: string;
  role: 'editor' | 'viewer';
}

const errorSchema = z.object({ error: z.string() });

/** Sends an authorized request. Throws an Error whose message can be shown to the user. */
export async function request(path: string, token: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error('The server could not be reached');
  }
  if (!response.ok) {
    const body = errorSchema.safeParse(await response.json().catch(() => null));
    throw new Error(body.success ? body.data.error : `The request failed (HTTP ${response.status})`);
  }
  return response;
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');
