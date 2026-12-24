import { createApp } from '../app.js';
import type { AppDeps } from '../app.js';
import type { MediaService, StoredAsset } from '../services/media.js';

/** Fake identity provider: `alice-token` proves alice-uid, anything unknown is rejected. */
export const verifyToken: AppDeps['verifyToken'] = async (token) => {
  const name = /^(alice|bob)-token$/.exec(token)?.[1];
  if (!name) throw new Error('invalid token');
  return { uid: `${name}-uid`, username: name };
};

export function createTestApp(deps: Partial<AppDeps> = {}) {
  return createApp({ clientOrigin: 'http://localhost:5173', verifyToken, media: null, publishPost: null, ...deps });
}

/**
 * Fake storage provider: `assets` holds what "was uploaded".
 * Signing uses the real SDK in media.test.ts and is not needed here.
 */
export function createFakeMedia() {
  const assets = new Map<string, StoredAsset>();
  const media: MediaService = {
    deliveryPrefix: 'https://res.cloudinary.com/demo/image/upload/',
    createUpload: () => {
      throw new Error('not used');
    },
    findAsset: async (publicId) => assets.get(publicId) ?? null,
  };
  return { media, assets };
}
