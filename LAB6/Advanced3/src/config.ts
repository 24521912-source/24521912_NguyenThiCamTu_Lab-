import * as z from 'zod';

const list = z.string().transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean));

const configSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(8787),
  /** Exact Host header values, with the port when it is not the default one. */
  MCP_ALLOWED_HOSTS: list.pipe(z.array(z.string().regex(/^[a-z0-9.-]+(:\d+)?$/)).min(1)),
  /** Exact origins. A wildcard or "null" does not parse as an origin and is refused. */
  MCP_ALLOWED_ORIGINS: list.pipe(
    z.array(z.string().refine((value) => URL.canParse(value) && new URL(value).origin === value, 'Expected an exact origin such as https://example.com')).min(1),
  ),
  MCP_AUTH_TOKEN: z.string().min(32),
  /** The one repository whose evidence can be read. */
  GITHUB_REPOSITORY: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  GITHUB_READ_TOKEN: z.string().min(1),
});

export type Config = z.infer<typeof configSchema>;

/** Reads the environment. The error names the variables but never prints their values. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(env);
  if (result.success) return result.data;
  const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
  throw new Error(`Missing or invalid configuration: ${names.join(', ')}. See .env.example.`);
}
