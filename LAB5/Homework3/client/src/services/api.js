const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || '/api'
).replace(/\/+$/, '');

async function authenticatedRequest(
  user,
  path,
  {
    method = 'GET',
    body,
    signal,
  } = {},
) {
  if (
    !user ||
    typeof user.getIdToken !== 'function'
  ) {
    throw new Error(
      'Sign in before accessing this endpoint.',
    );
  }

  const token = await user.getIdToken();

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(
    `${API_BASE_URL}${path}`,
    {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),
      cache: 'no-store',
      signal,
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

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof data.message === 'string'
        ? data.message
        : 'The request failed.',
    );
  }

  return data;
}

export async function fetchVerifiedIdentity(user) {
  const data = await authenticatedRequest(
    user,
    '/auth/me',
  );

  if (
    typeof data.user?.uid !== 'string' ||
    typeof data.user?.name !== 'string' ||
    data.user.uid !== user.uid
  ) {
    throw new Error(
      'Unexpected identity response.',
    );
  }

  return data.user;
}

export async function fetchRooms(user) {
  const data = await authenticatedRequest(
    user,
    '/rooms',
  );

  return data.rooms;
}

export async function fetchRoomMessages(
  user,
  roomId,
  {
    limit = 50,
    signal,
  } = {},
) {
  const path =
    `/rooms/${encodeURIComponent(roomId)}` +
    `/messages?limit=${encodeURIComponent(limit)}`;

  const data = await authenticatedRequest(
    user,
    path,
    {
      signal,
    },
  );

  if (
    data.roomId !== roomId ||
    !Array.isArray(data.messages)
  ) {
    throw new Error(
      'Unexpected room history response.',
    );
  }

  return data.messages;
}

export async function sendRoomMessage(
  user,
  roomId,
  text,
) {
  const path =
    `/rooms/${encodeURIComponent(roomId)}/messages`;

  const data = await authenticatedRequest(
    user,
    path,
    {
      method: 'POST',
      body: {
        text,
      },
    },
  );

  if (
    typeof data.message?._id !== 'string' ||
    data.message.roomId !== roomId
  ) {
    throw new Error(
      'Unexpected message response.',
    );
  }

  return data.message;
}