import {
  createPostRequestSchema,
  createReelRequestSchema,
  postSchema,
  reelSchema,
  signMediaRequestSchema,
  signMediaResponseSchema,
} from '@s3t/contracts';
import type { Delta, MediaKind } from '@s3t/contracts';
import { z } from 'zod';

import { ApiError, requestAsUser } from '../lib/http.ts';
import { uploadToStorage } from '../lib/upload.ts';

export type Values = Record<string, string>;

export interface ComposerState {
  values: Values;
  file: File | null;
  /** Keyed by field name; `file` for the selected media. */
  errors: Record<string, string>;
  phase: 'editing' | 'uploading' | 'saving';
  /** Percentage of bytes that the browser reports as sent. */
  progress: number;
  result: { ok: boolean; message: string } | null;
}

export type ComposerAction =
  | { type: 'value-changed'; name: string; value: string }
  | { type: 'file-chosen'; file: File | null; error?: string }
  | { type: 'rejected'; errors: Record<string, string> }
  | { type: 'upload-started' }
  | { type: 'progressed'; progress: number }
  | { type: 'saving-started' }
  | { type: 'failed'; message: string }
  | { type: 'published'; message: string };

export const emptyComposer: ComposerState = { values: {}, file: null, errors: {}, phase: 'editing', progress: 0, result: null };

function without(errors: Record<string, string>, name: string): Record<string, string> {
  return Object.fromEntries(Object.entries(errors).filter(([key]) => key !== name));
}

export function composerReducer(state: ComposerState, action: ComposerAction): ComposerState {
  switch (action.type) {
    case 'value-changed':
      return { ...state, values: { ...state.values, [action.name]: action.value }, errors: without(state.errors, action.name) };
    case 'file-chosen': {
      const errors = without(state.errors, 'file');
      return { ...state, file: action.file, errors: action.error ? { ...errors, file: action.error } : errors };
    }
    case 'rejected':
      return { ...state, errors: action.errors, result: null };
    case 'upload-started':
      return { ...state, errors: {}, phase: 'uploading', progress: 0, result: null };
    case 'progressed':
      return { ...state, progress: action.progress };
    case 'saving-started':
      return { ...state, errors: {}, phase: 'saving', result: null };
    case 'failed':
      // The fields keep their values, so the user can submit again.
      return { ...state, phase: 'editing', result: { ok: false, message: action.message } };
    case 'published':
      return { ...emptyComposer, result: { ok: true, message: action.message } };
  }
}

export interface ComposerConfig {
  kind: MediaKind;
  title: string;
  submitLabel: string;
  successMessage: string;
  fields: z.ZodType<Record<string, unknown>>;
  save: (body: Record<string, unknown>) => Promise<Delta>;
}

const now = () => new Date().toISOString();

export const postComposer: ComposerConfig = {
  kind: 'image',
  title: 'Add evidence',
  submitLabel: 'Publish evidence',
  successMessage: 'Your evidence is published.',
  fields: createPostRequestSchema.pick({ caption: true, imageAlt: true }).extend({
    // The select reports "no dossier" as an empty string.
    dossierId: z.string().default('').transform((id) => id || null),
  }),
  save: async (body) => ({ entity: 'post', committedAt: now(), record: await requestAsUser('POST', '/api/v2/posts', postSchema, { body }) }),
};

export const reelComposer: ComposerConfig = {
  kind: 'video',
  title: 'Add a reel',
  submitLabel: 'Publish reel',
  successMessage: 'Your reel is published.',
  fields: createReelRequestSchema.pick({ title: true, description: true }),
  save: async (body) => ({ entity: 'reel', committedAt: now(), record: await requestAsUser('POST', '/api/v2/reels', reelSchema, { body }) }),
};

export function describeFileProblem(kind: MediaKind, file: File | null): string | undefined {
  if (!file) return `Choose ${kind === 'image' ? 'an image' : 'a video'}.`;
  return signMediaRequestSchema.safeParse({ kind, mimeType: file.type, size: file.size }).error?.issues[0]?.message;
}

/** Remembers what one intent already achieved, so a retry neither uploads nor publishes twice. */
export interface Attempt {
  clientRequestId: string;
  file: File;
  publicId: string | null;
}

export async function publish(
  config: ComposerConfig,
  attempt: Attempt,
  fields: Record<string, unknown>,
  dispatch: (action: ComposerAction) => void,
  signal: AbortSignal,
): Promise<Delta> {
  const { file } = attempt;
  if (!attempt.publicId) {
    dispatch({ type: 'upload-started' });
    const body = { kind: config.kind, mimeType: file.type, size: file.size };
    const signed = await requestAsUser('POST', '/api/v2/media/sign', signMediaResponseSchema, { body, signal });
    await uploadToStorage(file, signed, (progress) => dispatch({ type: 'progressed', progress }), signal);
    attempt.publicId = signed.fields.public_id;
  }
  dispatch({ type: 'saving-started' });
  return config.save({ ...fields, clientRequestId: attempt.clientRequestId, publicId: attempt.publicId });
}

/** The API has decided: repeating the same request cannot succeed. An expired session can be renewed. */
export const isFinalRefusal = (error: unknown) => error instanceof ApiError && error.status < 500 && error.status !== 401;
