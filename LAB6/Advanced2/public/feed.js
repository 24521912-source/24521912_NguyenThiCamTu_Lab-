import { FeedState } from './feedState.js';

const $ = (id) => document.getElementById(id);
const KIND_LABELS = { posts: 'Post', reels: 'Reel', streaks: 'Losing streak' };

const config = await (await fetch('/api/config')).json();

/** null while signed out. The token lives only in memory, so a reload asks for the password again. */
let session = null;

async function signIn(email, password) {
  const response = await fetch(config.signInUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  if (!response.ok) throw new Error('Sign-in failed. Check the email and the password.');
  return (await response.json()).idToken;
}

async function api(token, path, body) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  const data = await response.json();
  if (response.ok) return data;
  // Firebase tokens last one hour.
  if (response.status === 401) signOut();
  throw new Error(data.error.message);
}

function setStatus(text, live = false) {
  $('status').textContent = text;
  $('status').classList.toggle('live', live);
}

/** User content is only ever assigned as text, never as HTML. */
function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function card(item, userId) {
  const article = element('article', 'card', '');
  article.setAttribute('aria-label', KIND_LABELS[item.kind]);

  const header = element('header', '', '');
  const time = element('time', '', new Date(item.createdAt).toLocaleString());
  time.dateTime = item.createdAt;
  const author = item.authorId === userId ? 'You' : `Member ${item.authorId.slice(0, 8)}`;
  header.append(element('span', `kind ${item.kind}`, KIND_LABELS[item.kind]), element('span', '', author), time);
  article.append(header);

  if (item.kind === 'streaks') {
    article.append(element('p', 'streak', `${item.team}: ${item.losses} ${item.losses === 1 ? 'loss' : 'losses'} in a row`));
  }
  article.append(element('p', '', item.text ?? item.caption ?? item.note));
  if (item.kind === 'reels') {
    const link = element('a', '', 'Watch the video');
    link.href = item.videoUrl; // The API accepts only https addresses.
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    article.append(link);
  }
  return article;
}

function render({ feed, userId }) {
  const items = feed.items();
  $('feed').replaceChildren(...items.map((item) => card(item, userId)));
  $('empty').hidden = items.length > 0;
}

/** Loads the feed again after every (re)connection, because events may have been missed. */
function connect(current) {
  const refresh = () =>
    current.feed
      .load(() => api(current.token, '/api/feed'))
      .then(() => session === current && render(current))
      .catch((error) => session === current && setStatus(error.message));

  void refresh();
  if (!config.pusher) {
    setStatus('Live updates are not configured. Reload to see new entries.');
    return;
  }

  const { key, cluster } = config.pusher;
  current.pusher = new Pusher(key, {
    cluster,
    channelAuthorization: {
      customHandler: ({ socketId, channelName }, callback) => {
        api(current.token, '/api/realtime/auth', { socket_id: socketId, channel_name: channelName }).then(
          (data) => callback(null, data),
          (error) => callback(error, null),
        );
      },
    },
  });
  const channel = current.pusher.subscribe('private-feed');
  channel.bind('feed.changed', (event) => {
    current.feed.apply(event);
    render(current);
  });
  channel.bind('pusher:subscription_succeeded', () => {
    setStatus('Live updates are on.', true);
    void refresh();
  });
  channel.bind('pusher:subscription_error', () => setStatus('Live updates were refused. Sign in again.'));
  current.pusher.connection.bind('state_change', (states) => {
    if (states.current !== 'connected') setStatus('Connecting to live updates…');
  });
}

function show(signedIn) {
  $('sign-in').hidden = signedIn;
  $('app').hidden = !signedIn;
}

function signOut() {
  session?.pusher?.disconnect();
  session = null;
  $('feed').replaceChildren();
  $('sign-in-error').textContent = '';
  show(false);
}

$('sign-in').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  $('sign-in-error').textContent = '';
  $('sign-in-button').disabled = true;
  try {
    const token = await signIn(form.email.value, form.password.value);
    const { id, roles } = await api(token, '/api/me');
    form.reset();
    session = { token, userId: id, feed: new FeedState(), pusher: null };
    $('me').textContent = `User ID ${id} · ${roles.join(', ') || 'no role'}`;
    show(true);
    connect(session);
  } catch (error) {
    $('sign-in-error').textContent = error.message;
  } finally {
    $('sign-in-button').disabled = false;
  }
});

$('sign-out').addEventListener('click', signOut);

/** A repeated attempt with the same text keeps its request ID, so the API stores it once. */
let draft = { text: '', clientRequestId: '' };

$('composer').addEventListener('submit', async (event) => {
  event.preventDefault();
  const current = session;
  const text = $('text').value.trim();
  if (!current || !text) return;
  if (draft.text !== text) draft = { text, clientRequestId: crypto.randomUUID() };

  $('post-button').disabled = true;
  $('composer-error').textContent = '';
  try {
    const item = await api(current.token, '/api/content/posts', draft);
    draft = { text: '', clientRequestId: '' };
    $('text').value = '';
    current.feed.apply({ type: 'upsert', item });
    if (session === current) render(current);
  } catch (error) {
    $('composer-error').textContent = error.message;
  } finally {
    $('post-button').disabled = false;
  }
});

show(false);
