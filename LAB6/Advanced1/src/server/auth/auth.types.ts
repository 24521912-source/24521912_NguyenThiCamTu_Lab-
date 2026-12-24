/** Identity proven by an ID token. */
export interface AuthenticatedUser {
  uid: string;
  name: string;
}

/** Resolves with the proven identity. Rejects with TokenExpiredError, or any other error if invalid. */
export type TokenVerifier = (idToken: string) => Promise<AuthenticatedUser>;

export class TokenExpiredError extends Error {
  constructor() {
    super('The ID token has expired.');
    this.name = 'TokenExpiredError';
  }
}
