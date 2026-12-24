import { z } from 'zod';

const ServerEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4100),
  FIREBASE_PROJECT_ID: z.string().trim().min(1),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  CLIENT_ORIGIN: z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin),
});

export type ServerConfig = z.infer<typeof ServerEnvSchema>;

/** Error messages list variable names only, so values can never leak into logs. */
export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const result = ServerEnvSchema.safeParse(env);

  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid or missing server environment variables: ${names.join(', ')}`);
  }

  return result.data;
}
