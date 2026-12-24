import { z } from 'zod';

/** GET /api/health */
export const healthSchema = z.object({ status: z.literal('ok') });

export * from './canonical.ts';
export * from './demoSeason.ts';
export * from './evidence.ts';
export * from './football.ts';
export * from './matches.ts';
export * from './media.ts';
export * from './realtime.ts';
export * from './requests.ts';
export * from './standings.ts';
