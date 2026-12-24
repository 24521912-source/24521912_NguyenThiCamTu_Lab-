import type { RequestHandler } from 'express';

import { HttpError } from '../http/errors.ts';
import { getUser } from './authenticate.ts';
import { permissionsOf } from './permissions.ts';
import type { Permission } from './permissions.ts';

/** Mount behind authenticate. */
export function authorize(permission: Permission): RequestHandler {
  return (_req, res, next) => {
    if (!permissionsOf(getUser(res).roles).includes(permission)) {
      throw new HttpError(403, 'forbidden', 'You do not have permission to do this.');
    }
    next();
  };
}
