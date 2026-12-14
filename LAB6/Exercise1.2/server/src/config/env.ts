import { z } from 'zod';

const nonEmpty = z.string().trim().min(1);
const httpUrl = z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, ''));
/** Blank lines such as `R2_ACCOUNT_ID=` in .env mean "not set". */
const blankAsUndefined = (value: unknown) => (value === '' ? undefined : value);

const ServerEnvSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MONGODB_URI: nonEmpty,
    FIREBASE_PROJECT_ID: nonEmpty,
    R2_ACCOUNT_ID: z.preprocess(blankAsUndefined, nonEmpty.optional()),
    // Overrides the R2 endpoint, e.g. a local S3-compatible server during development.
    STORAGE_ENDPOINT: z.preprocess(blankAsUndefined, httpUrl.optional()),
    R2_ACCESS_KEY_ID: nonEmpty,
    R2_SECRET_ACCESS_KEY: nonEmpty,
    R2_BUCKET: nonEmpty,
    UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().min(1).max(300).default(120),
    CDN_BASE_URL: httpUrl,
  })
  .refine((env) => env.R2_ACCOUNT_ID || env.STORAGE_ENDPOINT, {
    path: ['R2_ACCOUNT_ID'],
    error: 'Set R2_ACCOUNT_ID or STORAGE_ENDPOINT',
  })
  .transform(({ STORAGE_ENDPOINT, R2_ACCOUNT_ID, ...env }) => ({
    ...env,
    STORAGE_ENDPOINT: STORAGE_ENDPOINT ?? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  }));

export type ServerConfig = z.infer<typeof ServerEnvSchema>;

/**
 * Validates server-only configuration. Error messages list variable names only,
 * never their values, so secrets cannot leak into logs.
 */
export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const result = ServerEnvSchema.safeParse(env);

  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Invalid or missing server environment variables: ${names.join(', ')}`);
  }

  return result.data;
}
