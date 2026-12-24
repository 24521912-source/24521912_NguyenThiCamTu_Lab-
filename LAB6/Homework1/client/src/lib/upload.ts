import type { SignMediaResponse } from '@lab6-hw1/contracts';

/**
 * Sends the image straight to Cloudinary as native FormData. XMLHttpRequest is used because
 * fetch cannot report how many bytes were sent.
 */
export function uploadToStorage(
  file: File,
  { uploadUrl, fields }: SignMediaResponse,
  onProgress: (percent: number) => void,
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
      else reject(new Error(`The storage provider rejected the image (HTTP ${xhr.status}). Submit it again.`));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading the image. Submit it again.'));
    xhr.onabort = () => reject(new Error('The upload was cancelled.'));

    xhr.send(form);
  });
}
