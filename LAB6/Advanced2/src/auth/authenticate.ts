import type { RequestHandler, Response } from 'express';

import type { PrismaClient } from '../generated/prisma/client.ts';
import { HttpError } from '../http/errors.ts';
import { findOrCreateUser } from '../identity/userRepository.ts';
import type { AppUser } from '../identity/userRepository.ts';
import { TokenExpiredError } from './tokenVerifier.ts';
import type { TokenVerifier } from './tokenVerifier.ts';

/** Proves the identity from the bearer token, then reads the current roles from PostgreSQL. */
export function authenticate(verifyToken: TokenVerifier, prisma: PrismaClient): RequestHandler {
  return async (req, res, next) => {
    const token = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw new HttpError(401, 'missing_token', 'Sign in to continue.');

    const externalId = await verifyToken(token).catch((error: unknown) => {
      throw error instanceof TokenExpiredError
        ? new HttpError(401, 'expired_token', 'Your session has expired. Sign in again.')
        : new HttpError(401, 'invalid_token', 'Your session could not be verified. Sign in again.');
    });
    res.locals.user = await findOrCreateUser(prisma, externalId);
    next();
  };
}

/** The user set by authenticate; the only source of identity in the routes. */
export function getUser(res: Response): AppUser {
  const user = res.locals.user as AppUser | undefined;
  if (!user) throw new Error('authenticate must run before this handler');
  return user;
}
