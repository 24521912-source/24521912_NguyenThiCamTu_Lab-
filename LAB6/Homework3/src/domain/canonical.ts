export interface VersionedRecord {
  id: string;
  version: number;
}

/**
 * Decides whether `candidate` replaces `current`, where both share one ID.
 *
 * The higher version wins. Two different records with the same version are a
 * publishing mistake, so the serialized content breaks the tie. That choice is
 * arbitrary, but every client makes the same one regardless of arrival order.
 */
export function supersedes<T extends VersionedRecord>(candidate: T, current: T): boolean {
  if (candidate.version !== current.version) {
    return candidate.version > current.version;
  }
  return JSON.stringify(candidate) > JSON.stringify(current);
}

/** Keeps one authoritative record per ID. */
export function resolveCanonical<T extends VersionedRecord>(records: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const record of records) {
    const current = byId.get(record.id);
    if (!current || supersedes(record, current)) {
      byId.set(record.id, record);
    }
  }
  return [...byId.values()];
}
