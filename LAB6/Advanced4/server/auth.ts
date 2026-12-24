import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler, Response } from 'express';
import type { Config, Role, User } from './config.ts';
import { HttpError } from './errors.ts';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Accepts "Authorization: Bearer <token>". Digests have equal length, and every user is compared
 * without an early exit, so the response time does not depend on how much of a token is correct.
 */
export function authenticate(users: Config['users']): RequestHandler {
  const known = users.map(({ id, role, token }) => ({ user: { id, role }, digest: digest(token) }));

  return (req, res, next) => {
    const presented = digest(/^Bearer ([\w-]+)$/i.exec(req.get('authorization') ?? '')?.[1] ?? '');
    let user: User | undefined;
    for (const entry of known) {
      if (timingSafeEqual(entry.digest, presented)) user = entry.user;
    }
    if (!user) {
      res.set('WWW-Authenticate', 'Bearer');
      throw new HttpError(401, 'Sign in with a valid access token');
    }
    res.locals.user = user;
    next();
  };
}

/** The user set by `authenticate`. Fails closed when a route forgot that middleware. */
export function currentUser(res: Response): User {
  const user = res.locals.user as User | undefined;
  if (!user) throw new HttpError(401, 'Sign in with a valid access token');
  return user;
}

export function requireRole(role: Role): RequestHandler {
  return (_req, res, next) => {
    if (currentUser(res).role !== role) throw new HttpError(403, `This action needs the ${role} role`);
    next();
  };
}
