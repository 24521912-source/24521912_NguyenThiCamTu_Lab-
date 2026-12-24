import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';

/** An expected failure whose status and message are safe to show to the client. */
export class HttpError extends Error {
  readonly status: number;
  readonly issues?: unknown;

  constructor(status: number, message: string, issues?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.issues = issues;
  }
}

/** Validates untrusted input; throws a 400 that the central handler turns into JSON. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HttpError(400, 'Invalid request body', z.flattenError(result.error).fieldErrors);
  }
  return result.data;
}

/** body-parser errors carry an http-errors style 4xx status. */
function clientErrorStatus(err: unknown): number | undefined {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

/** Express 5 forwards rejected async handlers here, so routes throw instead of catching. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, issues: err.issues });
    return;
  }

  const status = clientErrorStatus(err);
  if (status !== undefined) {
    res.status(status).json({ error: status === 413 ? 'Request body too large' : 'Invalid request body' });
    return;
  }

  // Internal details stay in the server log.
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
};
