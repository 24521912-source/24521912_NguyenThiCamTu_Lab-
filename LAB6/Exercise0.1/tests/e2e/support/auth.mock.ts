interface MockUser {
  uid: string;
  email: string | null;
}

type AuthListener = (
  user: MockUser | null,
) => void;

const auth = {
  name: 'e2e-auth',
};

const accounts = new Map<string, string>([
  ['student@example.com', 'password123'],
]);

const listeners = new Set<AuthListener>();

let currentUser: MockUser | null = null;

let subscriptionCount = 0;
let unsubscriptionCount = 0;

let loginCalls = 0;
let registerCalls = 0;
let logoutCalls = 0;

let holdLogin = false;

let releasePendingLogin:
  | (() => void)
  | undefined;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener(currentUser);
  }
}

function createError(code: string): Error {
  return Object.assign(
    new Error(code),
    { code },
  );
}

function createUser(email: string): MockUser {
  return {
    uid: `mock-${email}`,
    email,
  };
}

export function getFirebaseAuth() {
  return auth;
}

export function onAuthStateChanged(
  _auth: object,
  listener: AuthListener,
): () => void {
  subscriptionCount += 1;

  listeners.add(listener);

  queueMicrotask(() => {
    if (listeners.has(listener)) {
      listener(currentUser);
    }
  });

  return () => {
    if (listeners.delete(listener)) {
      unsubscriptionCount += 1;
    }
  };
}

export async function signInWithEmailAndPassword(
  _auth: object,
  email: string,
  password: string,
) {
  loginCalls += 1;

  if (holdLogin) {
    holdLogin = false;

    await new Promise<void>((resolve) => {
      releasePendingLogin = resolve;
    });
  }

  if (accounts.get(email) !== password) {
    throw createError(
      'auth/invalid-credential',
    );
  }

  currentUser = createUser(email);

  notifyListeners();

  return {
    user: currentUser,
  };
}

export async function createUserWithEmailAndPassword(
  _auth: object,
  email: string,
  password: string,
) {
  registerCalls += 1;

  if (accounts.has(email)) {
    throw createError(
      'auth/email-already-in-use',
    );
  }

  if (password.length < 6) {
    throw createError(
      'auth/weak-password',
    );
  }

  accounts.set(email, password);

  currentUser = createUser(email);

  notifyListeners();

  return {
    user: currentUser,
  };
}

export async function signOut(): Promise<void> {
  logoutCalls += 1;

  currentUser = null;

  notifyListeners();
}

function getStats() {
  return {
    subscriptionCount,
    unsubscriptionCount,

    activeSubscriptions:
      listeners.size,

    loginCalls,
    registerCalls,
    logoutCalls,
  };
}

interface AuthTestControls {
  getStats: typeof getStats;
  holdNextLogin: () => void;
  releaseLogin: () => void;
}

declare global {
  interface Window {
    __authTest: AuthTestControls;
  }
}

window.__authTest = {
  getStats,

  holdNextLogin() {
    holdLogin = true;
  },

  releaseLogin() {
    releasePendingLogin?.();

    releasePendingLogin = undefined;
  },
};