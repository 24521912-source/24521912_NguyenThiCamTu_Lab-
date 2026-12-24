import { SignMediaResponseSchema } from '@lab6-hw1/contracts';
import type { SignMediaRequest, SignMediaResponse } from '@lab6-hw1/contracts';

import { postJson } from './http';

export function signMedia(file: File): Promise<SignMediaResponse> {
  // The server validates the MIME type again, so an unexpected one ends in a 400.
  const body = { mimeType: file.type, size: file.size } satisfies Record<keyof SignMediaRequest, unknown>;
  return postJson('/api/v2/media/sign', SignMediaResponseSchema, body);
}
