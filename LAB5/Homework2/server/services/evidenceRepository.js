import {
  isValidReelId,
  validateEvidenceCollection,
} from '../../src/domain/evidence.js';

import {
  evidenceFixtures,
} from '../data/evidenceFixtures.js';

export function createEvidenceRepository(
  records = evidenceFixtures,
) {
  validateEvidenceCollection(records);

  const storedRecords = structuredClone(records);

  const recordsById = new Map(
    storedRecords.map(
      (record) => [record.id, record],
    ),
  );

  function listEvidence() {
    return structuredClone(storedRecords);
  }

  function getEvidenceById(reelId) {
    if (!isValidReelId(reelId)) {
      throw new TypeError('Invalid reel ID.');
    }

    const record = recordsById.get(reelId);

    return record
      ? structuredClone(record)
      : null;
  }

  return Object.freeze({
    listEvidence,
    getEvidenceById,
  });
}

export const evidenceRepository =
  createEvidenceRepository();