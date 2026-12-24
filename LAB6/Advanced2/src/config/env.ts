import { z } from 'zod';

import type { ClientConfig } from '../routes/feed.ts';

const EnvSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4400),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
    FIREBASE_PROJECT_ID: z.string().trim().min(1),
    FIREBASE_WEB_API_KEY: z.string().trim().min(1),
    FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  })
  // With this variable set, Firebase Admin accepts unsigned tokens. `demo-` project IDs
  // can never belong to a real project, so a real one always gets real verification.
  .refine((env) => !env.FIREBASE_AUTH_EMULATOR_HOST || env.FIREBASE_PROJECT_ID.startsWith('demo-'), {
    path: ['FIREBASE_AUTH_EMULATOR_HOST'],
  });

const PusherSchema = z
  .object({
    PUSHER_APP_ID: z.string().min(1),
    PUSHER_KEY: z.string().min(1),
    PUSHER_SECRET: z.string().min(1),
    PUSHER_CLUSTER: z.string().min(1),
  })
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
    throw new Error(`Invalid or missing environment variables: ${names.join(', ')}`);
  }
  return result.data;
}

/** Copies the public values one by one, so a new secret can never reach the browser by accident. */
function clientConfigOf(
  env: z.output<typeof EnvSchema>,
  pusher: z.output<typeof PusherSchema> | null,
): ClientConfig {
  const host = env.FIREBASE_AUTH_EMULATOR_HOST ? `http://${env.FIREBASE_AUTH_EMULATOR_HOST}/` : 'https://';
  const key = encodeURIComponent(env.FIREBASE_WEB_API_KEY);
  return {
    signInUrl: `${host}identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`,
    pusher: pusher && { key: pusher.key, cluster: pusher.cluster },
  };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  // All blank: live updates are off. Some blank: a configuration error.
  const usesPusher = Object.entries(env).some(([name, value]) => name.startsWith('PUSHER_') && value);
  const values = parseEnv(EnvSchema, env);
  const pusher = usesPusher ? parseEnv(PusherSchema, env) : null;
  return { ...values, pusher, clientConfig: clientConfigOf(values, pusher) };
}
