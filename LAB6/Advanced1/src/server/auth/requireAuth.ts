import type { RequestHandler, Response } from 'express';

import { HttpError } from '../errors.ts';
import { TokenExpiredError } from './auth.types.ts';
import type { AuthenticatedUser, TokenVerifier } from './auth.types.ts';

export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new HttpError(401, 'missing_token', 'Sign in to continue.');

    res.locals.user = await verifyToken(token).catch((error: unknown) => {
      throw error instanceof TokenExpiredError
        ? new HttpError(401, 'expired_token', 'Your session has expired. Sign in again.')
        : new HttpError(401, 'invalid_token', 'Your session could not be verified. Sign in again.');
    });
    next();
  };
}

/** Identity set by requireAuth; the only source of ownership. */
export function getUser(res: Response): AuthenticatedUser {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) throw new Error('requireAuth must run before this handler');
  return user;
}
