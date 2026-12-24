import { Router } from 'express';

import { getUser } from '../auth/authenticate.ts';
import { permissionsOf } from '../auth/permissions.ts';

/** Any signed-in user may ask who they are, even without a role. */
export function createMeRouter(): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const { id, roles } = getUser(res);
    res.json({ id, roles, permissions: permissionsOf(roles) });
  });

  return router;
}
