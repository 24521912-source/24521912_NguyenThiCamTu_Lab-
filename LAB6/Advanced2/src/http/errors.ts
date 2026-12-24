import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';

/** An expected failure whose code and message are safe to send to the client. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

/** Validates untrusted input; the thrown 400 becomes JSON in the error handler. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.join('.');
    const message = issue?.message ?? 'Invalid request.';
    throw new HttpError(400, 'invalid_request', field ? `${field}: ${message}` : message);
  }
  return result.data;
}

/** body-parser failures (malformed JSON, oversized body) carry their own 4xx status. */
function toHttpError(error: unknown): HttpError {
  if (error instanceof HttpError) return error;

  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new HttpError(status, 'invalid_request', 'Invalid request body.');
  }

  // Internal details stay in the server log.
  console.error(error);
  return new HttpError(500, 'internal_error', 'Something went wrong on the server.');
}

/** Express 5 forwards rejected async handlers here, so routes throw instead of catching. */
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const { status, code, message } = toHttpError(error);
  res.status(status).json({ error: { code, message } });
};
