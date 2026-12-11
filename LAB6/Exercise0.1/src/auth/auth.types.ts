export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegistrationPayload {
  email: string;
  password: string;
}

export interface AuthUser {
  uid: string;
  email: string | null;
}

export type AuthState =
  | {
      status: 'loading';
      user: null;
      error: null;
    }
  | {
      status: 'signed-out';
      user: null;
      error: null;
    }
  | {
      status: 'signed-in';
      user: AuthUser;
      error: null;
    }
  | {
      status: 'error';
      user: null;
      error: string;
    };