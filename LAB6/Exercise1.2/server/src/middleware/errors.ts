import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';

/** An expected failure whose status and message are safe to show to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Validates untrusted input with Zod; throws a 400 HttpError so the central handler responds. */
export function parseInput<T extends z.ZodType>(
  schema: T,
  input: unknown,
  message = 'Invalid request body',
): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HttpError(400, message, z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

/** Errors from body-parser and similar libraries carry an http-errors style 4xx status. */
function clientErrorStatus(err: unknown): number | undefined {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

/**
 * Registered after all routes. Express 5 forwards rejected promises from async
 * handlers here, so routes throw instead of wrapping every body in try/catch.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  // A streamed response cannot be replaced; let Express close the connection.
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    const body = err.details === undefined ? { error: err.message } : { error: err.message, issues: err.details };
    res.status(err.status).json(body);
    return;
  }

  // Multer messages come from a fixed table and never include client-supplied data.
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message, code: err.code });
    return;
  }

  const status = clientErrorStatus(err);
  if (status !== undefined) {
    res.status(status).json({ error: status === 413 ? 'Request body too large' : 'Invalid request body' });
    return;
  }

  // Internal details (stack traces, connection strings) are logged server-side only.
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
