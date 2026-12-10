import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  createEvidenceRepository,
} from '../server/services/evidenceRepository.js';

import {
  evidenceFixtures,
} from '../server/data/evidenceFixtures.js';

describe('Evidence repository', () => {
  it('returns all available evidence records', () => {
    const repository =
      createEvidenceRepository();

    const records = repository.listEvidence();

    expect(records).toHaveLength(3);

    expect(records.map((record) => record.id))
      .toEqual([
        'reel-001',
        'reel-002',
        'reel-003',
      ]);
  });

  it('retrieves evidence by its identifier', () => {
    const repository =
      createEvidenceRepository();

    const record =
      repository.getEvidenceById('reel-001');

    expect(record.id).toBe('reel-001');

    expect(record.provenance.kind)
      .toBe('synthetic');
  });

  it('returns null for unknown evidence', () => {
    const repository =
      createEvidenceRepository();

    expect(
      repository.getEvidenceById('reel-999'),
    ).toBeNull();
  });

  it('rejects malformed evidence identifiers', () => {
    const repository =
      createEvidenceRepository();

    expect(() =>
      repository.getEvidenceById('../reel-001'),
    ).toThrow('Invalid reel ID');
  });

  it('protects stored records from external modification', () => {
    const repository =
      createEvidenceRepository();

    const record =
      repository.getEvidenceById('reel-001');

    record.title = 'Modified title';

    record.telemetry.desyncMilliseconds = 999;

    const storedRecord =
      repository.getEvidenceById('reel-001');

    expect(storedRecord.title)
      .toBe(evidenceFixtures[0].title);

    expect(storedRecord.telemetry.desyncMilliseconds)
      .toBe(18);
  });

  it('protects the stored collection from modification', () => {
    const repository =
      createEvidenceRepository();

    const records =
      repository.listEvidence();

    records.pop();

    expect(
      repository.listEvidence(),
    ).toHaveLength(3);
  });

  it('isolates stored data from the original input', () => {
    const source = structuredClone(evidenceFixtures);

    const repository =
      createEvidenceRepository(source);

    source[0].title = 'Changed source title';

    expect(
      repository.getEvidenceById('reel-001').title,
    ).toBe(evidenceFixtures[0].title);
  });

  it('rejects invalid source records during initialization', () => {
    expect(() =>
      createEvidenceRepository([
        {
          id: 'reel-001',
        },
      ]),
    ).toThrow(TypeError);
  });

  it('does not expose mutation methods', () => {
    const repository =
      createEvidenceRepository();

    expect(Object.keys(repository)).toEqual([
      'listEvidence',
      'getEvidenceById',
    ]);

    expect(
      Object.isFrozen(repository),
    ).toBe(true);
  });
});