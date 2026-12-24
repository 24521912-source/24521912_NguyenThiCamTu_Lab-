import { verifyGrant, type GrantPayload } from './approvalGrant.ts';
import { ToolFailure } from './projectRoot.ts';

/** Server-side verifier that accepts each grant once. */
export class GrantStore {
  readonly #key: string;
  readonly #used = new Set<string>();

  constructor(key: string) {
    if (!/^[0-9a-f]{64}$/.test(key)) throw new ToolFailure('The approval key is malformed.');
    this.#key = key;
  }

  /** Verifies and consumes a grant. It stays consumed even if the patch is refused afterwards. */
  consume(token: unknown): GrantPayload {
    const grant = verifyGrant(this.#key, token);
    if (this.#used.has(grant.nonce)) throw new ToolFailure('The approval was already used. Nothing was changed.');
    this.#used.add(grant.nonce);
    return grant;
  }
}
