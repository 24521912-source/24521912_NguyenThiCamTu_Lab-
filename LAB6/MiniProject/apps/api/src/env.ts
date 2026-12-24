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
  return parseEnv(serverEnvSchema, env);
}
