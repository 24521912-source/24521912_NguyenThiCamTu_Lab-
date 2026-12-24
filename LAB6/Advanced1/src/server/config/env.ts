import { z } from 'zod';

const required = z.string().trim().min(1);

const ServerEnvSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4300),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    FIREBASE_PROJECT_ID: required,
    FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  })
  // With this variable set, Firebase Admin accepts unsigned tokens. `demo-` project IDs
  // can never belong to a real project, so a real one always gets real verification.
  .refine((env) => !env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_PROJECT_ID.startsWith('demo-'), {
    path: ['FIREBASE_AUTH_EMULATOR_HOST'],
  });

const PusherEnvSchema = z
  .object({ PUSHER_APP_ID: required, PUSHER_KEY: required, PUSHER_SECRET: required, PUSHER_CLUSTER: required })
  .transform((env) => ({
    appId: env.PUSHER_APP_ID,
    key: env.PUSHER_KEY,
    secret: env.PUSHER_SECRET,
    cluster: env.PUSHER_CLUSTER,
  }));

/** Error messages list variable names only, so values can never leak into logs. */
function parseEnv<T extends z.ZodType>(schema: T, env: NodeJS.ProcessEnv): z.output<T> {
  const result = schema.safeParse(env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid or missing server environment variables: ${names.join(', ')}`);
  }
  return result.data;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env) {
  // All blank: live updates are off. Some blank: a configuration error.
  const usesPusher = Object.entries(env).some(([name, value]) => name.startsWith('PUSHER_') && value?.trim());

  return {
    ...parseEnv(ServerEnvSchema, env),
    pusher: usesPusher ? parseEnv(PusherEnvSchema, env) : null,
  };
}
