import { z } from 'zod';

const required = z.string().trim().min(1);

const serverEnvSchema = z.object({
  HOST: required.default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4200),
  FIREBASE_PROJECT_ID: required,
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  CLIENT_ORIGIN: z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin),
  /** Comma-separated Firebase UIDs. Kept on the server, so no client can grant itself the role. */
  MODERATOR_UIDS: z
    .string()
    .default('')
    .transform((list) => new Set(list.split(',').map((uid) => uid.trim()).filter(Boolean))),
});

const storageEnvSchema = z
  .object({ CLOUDINARY_CLOUD_NAME: required, CLOUDINARY_API_KEY: required, CLOUDINARY_API_SECRET: required })
  .transform((env) => ({ cloudName: env.CLOUDINARY_CLOUD_NAME, apiKey: env.CLOUDINARY_API_KEY, apiSecret: env.CLOUDINARY_API_SECRET }));

const pusherEnvSchema = z
  .object({ PUSHER_APP_ID: required, PUSHER_KEY: required, PUSHER_SECRET: required, PUSHER_CLUSTER: required })
  .transform((env) => ({ appId: env.PUSHER_APP_ID, key: env.PUSHER_KEY, secret: env.PUSHER_SECRET, cluster: env.PUSHER_CLUSTER }));

/** Error messages list variable names only, so values can never leak into logs. */
function parseEnv<T extends z.ZodType>(schema: T, env: NodeJS.ProcessEnv): z.output<T> {
  const result = schema.safeParse(env);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid or missing server environment variables: ${names.join(', ')}`);
  }
  return result.data;
}

/** All variables blank: the integration is off. Some blank: a configuration error. */
function parseOptional<T extends z.ZodType>(schema: T, prefix: string, env: NodeJS.ProcessEnv): z.output<T> | null {
  const isSet = Object.entries(env).some(([name, value]) => name.startsWith(prefix) && value?.trim());
  return isSet ? parseEnv(schema, env) : null;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env) {
  return {
    ...parseEnv(serverEnvSchema, env),
    storage: parseOptional(storageEnvSchema, 'CLOUDINARY_', env),
    pusher: parseOptional(pusherEnvSchema, 'PUSHER_', env),
  };
}
