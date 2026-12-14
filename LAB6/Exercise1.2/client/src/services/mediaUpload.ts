import { getIdToken } from '../auth/auth';
import { SignResponseSchema, validateMediaFile } from '../schemas/media';

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

export type ProgressListener = (fraction: number) => void;

async function requestUploadUrl(file: File) {
  const idToken = await getIdToken();
  const response = await fetch('/api/v2/media/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ mimeType: file.type, size: file.size }),
  });

  if (!response.ok) {
    throw new UploadError(
      response.status === 401
        ? 'Your session has expired. Please sign in again.'
        : response.status >= 500
          ? `The upload service is unavailable (HTTP ${response.status}). Please try again later.`
          : `The server refused to authorize this upload (HTTP ${response.status}).`,
    );
  }

  const parsed = SignResponseSchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new UploadError('The server returned an invalid upload authorization.');
  }

  return parsed.data;
}

/** PUTs the raw File to the presigned URL; XHR is used because fetch cannot report upload progress. */
function putToStorage(uploadUrl: string, file: File, onProgress?: ProgressListener): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    // Must equal the MIME type the server signed, otherwise storage rejects the signature.
    xhr.setRequestHeader('Content-Type', file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else {
        reject(new UploadError(`Storage rejected the upload (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new UploadError('Network error while uploading to storage.'));
    xhr.onabort = () => reject(new UploadError('The upload was cancelled.'));

    xhr.send(file);
  });
}

/**
 * Signs and uploads one image directly to object storage, resolving with its public URL.
 * Any failure rejects, so callers only persist a post after the binary is really stored.
 */
export async function uploadMedia(file: File, onProgress?: ProgressListener): Promise<string> {
  const invalid = validateMediaFile(file);
  if (invalid) throw new UploadError(invalid);

  const { uploadUrl, publicUrl } = await requestUploadUrl(file);
  await putToStorage(uploadUrl, file, onProgress);

  return publicUrl;
}
