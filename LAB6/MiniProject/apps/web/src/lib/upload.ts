import type { SignMediaResponse } from '@s3t/contracts';

/**
 * Sends the file straight to Cloudinary as native FormData. XMLHttpRequest is used because
 * fetch cannot report how many bytes were sent.
 */
export function uploadToStorage(
  file: File,
  { uploadUrl, fields }: SignMediaResponse,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const form = new FormData();
  Object.entries(fields).forEach(([name, value]) => form.append(name, value));
  form.append('file', file);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', uploadUrl);
    // No Content-Type header: the browser adds the multipart boundary itself.

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      // Submitting again requests new signed parameters, which also covers an expired signature.
      else reject(new Error(`The storage provider rejected the file (HTTP ${xhr.status}). Submit it again.`));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading the file. Submit it again.'));
    xhr.onabort = () => reject(new Error('The upload was cancelled.'));

    if (signal.aborted) {
      reject(new Error('The upload was cancelled.'));
      return;
    }
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}
