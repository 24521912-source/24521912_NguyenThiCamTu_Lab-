import express, { type Express } from 'express';
import * as z from 'zod/v4';

export const createReelBodySchema = z.strictObject({
  caption: z.string().trim().min(1).max(280),
  mediaId: z.string().regex(/^[\w-]{1,64}$/),
  visibility: z.enum(['public', 'followers']).default('public'),
});

export type CreateReelInput = z.infer<typeof createReelBodySchema>;

/** Business logic boundary: it only ever receives validated input. */
export interface ReelService {
  create(input: CreateReelInput): Promise<{ _id: string }>;
}

export function createReelsApp(service: ReelService): Express {
  const app = express();
  app.use(express.json({ limit: '10kb' }));

  app.post('/reels', async (req, res) => {
    // express types req.body as `any`; treat it as untrusted input instead.
    const body: unknown = req.body;
    const parsed = createReelBodySchema.safeParse(body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body.', issues: z.flattenError(parsed.error) });
      return;
    }
    res.status(201).json(await service.create(parsed.data));
  });

  return app;
}

/**
 * PLANTED INTERVIEW DEFECT (Challenge D fixture), kept only to reproduce the bug in tests.
 * req.body is passed straight to business logic, so any JSON shape reaches the service.
 */
export function createReelsAppUnsafe(service: ReelService): Express {
  const app = express();
  app.use(express.json());
  app.post('/reels', async (req, res) => {
    res.status(201).json(await service.create(req.body));
  });
  return app;
}
