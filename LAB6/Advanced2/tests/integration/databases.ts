function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy .env.example to .env first.`);
  return value;
}

/** The test database on the same server. No test ever receives the development address. */
function testDatabase(name: string): string {
  const url = new URL(required(name));
  url.pathname += '_test';
  return url.href;
}

export const testUrls = {
  owner: () => testDatabase('MIGRATION_DATABASE_URL'),
  runtime: () => testDatabase('DATABASE_URL'),
  mongo: () => testDatabase('MONGODB_URI'),
};
