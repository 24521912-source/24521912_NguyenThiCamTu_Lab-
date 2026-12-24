import type { RequestHandler, Response } from 'express';

import { HttpError } from './errors.js';

export interface AuthenticatedUser {
  uid: string;
  username: string;
}

/** Resolves with the identity an ID token proves; rejects for any invalid token. */
export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new HttpError(401, 'Missing bearer token');

    res.locals.user = await verifyToken(token).catch(() => {
      throw new HttpError(401, 'Invalid or expired token');
    });
    next();
  };
}

/** Identity set by requireAuth; the only source of authorship. */
export function getUser(res: Response): AuthenticatedUser {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) throw new Error('requireAuth must run before this handler');
  return user;
}
