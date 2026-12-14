import type { Request, RequestHandler } from 'express';

export interface AuthenticatedUser {
  uid: string;
  username: string;
}

/** Verifies a Firebase ID token and returns the identity it proves; rejects otherwise. */
export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const token = BEARER_PATTERN.exec(req.get('authorization') ?? '')?.[1];

    if (!token) {
      res.status(401).json({ error: 'Missing bearer token' });
      return;
    }

    try {
      req.user = await verifyToken(token);
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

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
