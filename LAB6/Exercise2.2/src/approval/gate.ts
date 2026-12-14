import type { PatchProposal } from '../patch/patch.ts';

export type Decision = 'approved' | 'denied' | 'cancelled';

/** Asks a human. Implementations must never derive the decision from model output. */
export type HumanPrompt = (proposal: PatchProposal, signal?: AbortSignal) => Promise<Decision>;

/** Single-use grant. Only grants recorded by the issuing gate are honored, so model text cannot fabricate one. */
export class ApprovalGrant {
  readonly binding: string;
  constructor(binding: string) {
    this.binding = binding;
  }
}

const bindingOf = (p: PatchProposal): string => `${p.id}:${p.patchSha256}:${p.baseSha256}`;

export class ApprovalGate {
  private readonly issued = new WeakSet<ApprovalGrant>();
  private readonly prompt: HumanPrompt;

  constructor(prompt: HumanPrompt) {
    this.prompt = prompt;
  }

  /** Returns a grant only on an explicit human 'approved'. Errors, denial and cancellation return null. */
  async request(proposal: PatchProposal, signal?: AbortSignal): Promise<ApprovalGrant | null> {
    let decision: Decision;
    try {
      decision = await this.prompt(proposal, signal);
    } catch {
      decision = 'cancelled';
    }
    if (decision !== 'approved' || signal?.aborted) return null;
    const grant = new ApprovalGrant(bindingOf(proposal));
    this.issued.add(grant);
    return grant;
  }

  /** Validates and consumes a grant for one exact proposal. Any later write needs a new approval. */
  consume(grant: unknown, proposal: PatchProposal): boolean {
    if (!(grant instanceof ApprovalGrant) || !this.issued.has(grant)) return false;
    this.issued.delete(grant);
    return grant.binding === bindingOf(proposal);
  }
}
