import { z } from 'zod';

const ServerEnvSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4300),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    FIREBASE_PROJECT_ID: z.string().trim().min(1),
    FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  })
  // With this variable set, Firebase Admin accepts unsigned tokens. `demo-` project IDs
  // can never belong to a real project, so a real one always gets real verification.
  .refine((env) => !env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_PROJECT_ID.startsWith('demo-'), {
    path: ['FIREBASE_AUTH_EMULATOR_HOST'],
  });

/** Error messages list variable names only, so values can never leak into logs. */
export function loadServerConfig(env: NodeJS.ProcessEnv = process.env) {
  const result = ServerEnvSchema.safeParse(env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid or missing server environment variables: ${names.join(', ')}`);
  }
  return result.data;
}
