import { z } from 'zod';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** An exact origin such as https://app.example.com: no path, no wildcard, and https unless it is loopback. */
const originSchema = z.string().refine(
  (value) => {
    if (value.includes('*') || !URL.canParse(value)) return false;
    const url = new URL(value);
    return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname)));
  },
  { error: 'must be an exact https origin (http is allowed for loopback only)' },
);

const tokenSchema = z
  .string()
  .regex(/^[\w-]{32,}$/, { error: 'tokens need at least 32 letters, digits, "-" or "_"' })
  .refine((token) => new Set(token).size >= 12, { error: 'tokens must be random' });

const userSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/, { error: 'invalid user name' }),
  role: z.enum(['editor', 'viewer']),
  token: tokenSchema,
});

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const envSchema = z
  .object({
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4640),
    PUBLIC_ORIGIN: originSchema.default('http://127.0.0.1:4640'),
    CORS_ORIGINS: z.string().default('').transform(splitList).pipe(z.array(originSchema)),
    API_USERS: z
      .string()
      .transform((value) =>
        splitList(value).map((entry) => {
          const [id, role, ...token] = entry.split(':');
          return { id, role, token: token.join(':') };
        }),
      )
      .pipe(z.array(userSchema).min(1))
      .refine((users) => new Set(users.map((user) => user.id)).size === users.length, { error: 'user names must be unique' })
      .refine((users) => new Set(users.map((user) => user.token)).size === users.length, { error: 'tokens must be unique' }),
    HSTS_MODE: z.enum(['off', 'basic', 'preload']).default('off'),
    MEDIA_DIR: z.string().min(1).default('data/media'),
  })
  .refine((env) => env.HSTS_MODE === 'off' || env.PUBLIC_ORIGIN.startsWith('https://'), {
    path: ['HSTS_MODE'],
    error: 'needs an https PUBLIC_ORIGIN',
  });

export type User = Pick<z.output<typeof userSchema>, 'id' | 'role'>;
export type Role = User['role'];
export type Config = ReturnType<typeof loadConfig>;

/** Throws an error that names the variables but never contains their values. */
export function loadConfig(env: NodeJS.ProcessEnv) {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid configuration\n${problems.join('\n')}`);
  }
  const { data } = result;
  return {
    host: data.HOST,
    port: data.PORT,
    publicOrigin: data.PUBLIC_ORIGIN,
    corsOrigins: data.CORS_ORIGINS,
    users: data.API_USERS,
    hstsMode: data.HSTS_MODE,
    mediaDir: data.MEDIA_DIR,
  };
}
