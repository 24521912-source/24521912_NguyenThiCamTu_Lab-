import type { Request, RequestHandler } from 'express';

import { HttpError } from './errors.js';

export interface AuthenticatedUser {
  uid: string;
  username: string;
}

/** Verifies a Firebase ID token and returns the identity it proves; rejects otherwise. */
export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const token = BEARER_PATTERN.exec(req.get('authorization') ?? '')?.[1];

    if (!token) {
      throw new HttpError(401, 'Missing bearer token');
    }

    // Verifier failures (expired, forged, wrong project) are all reported as one 401.
    req.user = await verifyToken(token).catch(() => {
      throw new HttpError(401, 'Invalid or expired token');
    });

    next();
  };
}

/** Identity for handlers mounted behind requireAuth; never taken from the request body. */
export function getAuthenticatedUser(req: Request): AuthenticatedUser {
  if (!req.user) {
    throw new Error('requireAuth must run before this handler');
  }

  return req.user;
}
