import { z } from 'zod';

const nonEmpty = z.string().trim().min(1);

/**
 * Public browser configuration. VITE_* values are embedded in the bundle,
 * so only public Firebase web-app settings belong here; storage credentials stay server-side.
 */
const ClientEnvSchema = z.object({
  VITE_FIREBASE_API_KEY: nonEmpty,
  VITE_FIREBASE_AUTH_DOMAIN: nonEmpty,
  VITE_FIREBASE_PROJECT_ID: nonEmpty,
  VITE_FIREBASE_APP_ID: nonEmpty,
});

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

export function readFirebaseConfig(env: Record<string, unknown> = import.meta.env): FirebaseWebConfig {
  const result = ClientEnvSchema.safeParse(env);

  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Missing Firebase configuration: ${names.join(', ')}`);
  }

  return {
    apiKey: result.data.VITE_FIREBASE_API_KEY,
    authDomain: result.data.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: result.data.VITE_FIREBASE_PROJECT_ID,
    appId: result.data.VITE_FIREBASE_APP_ID,
  };
}
