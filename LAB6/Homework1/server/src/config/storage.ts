import { v2 as cloudinary } from 'cloudinary';

export interface StorageCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** The SDK keeps one process-wide configuration, so this runs once at startup. */
export function configureStorage({ cloudName, apiKey, apiSecret }: StorageCredentials) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
    // Without this, SDK errors carry "key:secret" in their request options.
    hide_sensitive: true,
  });
  return cloudinary;
}
