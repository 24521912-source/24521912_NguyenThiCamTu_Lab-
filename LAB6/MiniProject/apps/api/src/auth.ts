import type { Me } from '@s3t/contracts';
import type { RequestHandler, Response } from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import { HttpError } from './errors.ts';

export interface Identity {
  uid: string;
  name: string;
}
export type AuthenticatedUser = Identity & Pick<Me, 'role'>;

/** Resolves with the identity an ID token proves; rejects for any invalid token. */
export type TokenVerifier = (idToken: string) => Promise<Identity>;

/**
 * Checks signature, expiry, issuer and audience of a Firebase ID token. Google's public keys
 * are enough for that, so no service-account key is needed.
 */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const auth = getAuth(getApps()[0] ?? initializeApp({ projectId }));

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    const name: unknown = decoded.name;
    return {
      uid: decoded.uid,
      // Posts are public, so the full email address must not become the author name.
      name: ((typeof name === 'string' && name.trim()) || decoded.email?.split('@')[0] || 'Member').slice(0, 80),
    };
  };
}

export interface Guards {
  /** 401 without a valid token. */
  requireUser: RequestHandler;
  /** 401 without a valid token, 403 for a signed-in user who is not a moderator. */
  requireModerator: RequestHandler[];
}

export function createGuards(verifyToken: TokenVerifier, moderatorUids: ReadonlySet<string>): Guards {
  const requireUser: RequestHandler = async (req, res, next) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new HttpError(401, 'Missing bearer token');

    const identity = await verifyToken(token).catch(() => {
      throw new HttpError(401, 'Invalid or expired token');
    });
    res.locals.user = { ...identity, role: moderatorUids.has(identity.uid) ? 'moderator' : 'member' } satisfies AuthenticatedUser;
    next();
  };
  const requireRole: RequestHandler = (_req, res, next) => {
    if (getUser(res).role !== 'moderator') throw new HttpError(403, 'Only a moderator can do this');
    next();
  };
  return { requireUser, requireModerator: [requireUser, requireRole] };
}

/** Identity set by requireUser; the only source of authorship. */
export function getUser(res: Response): AuthenticatedUser {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) throw new Error('requireUser must run before this handler');
  return user;
}
