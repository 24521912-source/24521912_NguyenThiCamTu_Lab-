import { auditPage, type AuditReport } from '../a11y/browserAudit.ts';

// ponytail: one browser at a time; use a small pool if parallel audits are ever needed.
let queue: Promise<unknown> = Promise.resolve();

export function auditWcagRoute(url: string, allowed: ReadonlySet<string>): Promise<AuditReport> {
  const audit = queue.then(() => auditPage(url, allowed));
  queue = audit.catch(() => {});
  return audit;
}
