const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api'
).replace(/\/+$/, '');

export async function fetchVerifiedIdentity(user) {
  if (!user || typeof user.getIdToken !== 'function') {
    throw new Error('Sign in before accessing this endpoint.');
  }

  const token = await user.getIdToken();

  const response = await fetch(
    `${API_BASE_URL}/auth/me`,
    {
      method: 'GET',

      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },

      cache: 'no-store',
    },
  );

  if (response.status === 401) {
    throw new Error(
      'Your session could not be verified. Sign in again.',
    );
  }

  if (response.status === 503) {
    throw new Error(
      'Authentication service is temporarily unavailable.',
    );
  }

  if (!response.ok) {
    throw new Error('Identity verification failed.');
  }

  const data = await response.json();

  if (
    typeof data.user?.uid !== 'string' ||
    typeof data.user?.name !== 'string' ||
    data.user.uid !== user.uid
  ) {
    throw new Error('Unexpected identity response.');
  }

  return data.user;
}