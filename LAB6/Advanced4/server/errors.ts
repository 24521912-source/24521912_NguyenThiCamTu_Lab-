import type { ErrorRequestHandler, RequestHandler } from 'express';

/** An error whose message is safe to show to the client. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const notFound: RequestHandler = () => {
  throw new HttpError(404, 'Not found');
};

/** Express and its parsers put a 4xx status on errors caused by the client, such as a malformed URL. */
function clientStatus(error: unknown): number | undefined {
  const status = error instanceof Error && 'status' in error ? error.status : undefined;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const status = clientStatus(error);
  if (status !== undefined) {
    res.status(status).json({ error: 'Invalid request' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
};
