import { describe, expect, it } from 'vitest';
import { DATASET_NOTICE, evidenceClips } from './evidenceClips';

const CLIP_ID_PATTERN = /^clip-\d{3}$/;
const CLIP_SOURCES = ['telemetry', 'handcam'];

describe('evidenceClips dataset', () => {
    it('contains a small non-empty list of clips', () => {
        expect(Array.isArray(evidenceClips)).toBe(true);
        expect(evidenceClips.length).toBeGreaterThan(0);
    });

    it('uses stable and unique clip IDs', () => {
        const ids = evidenceClips.map((clip) => clip.id);

        ids.forEach((id) => expect(id).toMatch(CLIP_ID_PATTERN));
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('gives every clip valid required fields', () => {
        evidenceClips.forEach((clip) => {
            expect(typeof clip.player).toBe('string');
            expect(clip.player.trim()).not.toBe('');
            expect(typeof clip.title).toBe('string');
            expect(clip.title.trim()).not.toBe('');
            expect(Number.isInteger(clip.fps)).toBe(true);
            expect(clip.fps).toBeGreaterThan(0);
            expect(CLIP_SOURCES).toContain(clip.source);
            expect(Number.isNaN(Date.parse(clip.recordedAt))).toBe(false);
        });
    });

    it('gives every clip structured telemetry information', () => {
        evidenceClips.forEach((clip) => {
            const { telemetry } = clip;

            expect(typeof telemetry.map).toBe('string');
            expect(Number.isInteger(telemetry.round)).toBe(true);
            expect(typeof telemetry.avgFrameTimeMs).toBe('number');
            expect(typeof telemetry.pingMs).toBe('number');
            expect(typeof telemetry.inputLatencyMs).toBe('number');
        });
    });

    it('marks every record as fictional demonstration data', () => {
        expect(DATASET_NOTICE).toMatch(/fictional/i);
        evidenceClips.forEach((clip) => {
            expect(clip.fictional).toBe(true);
        });
    });

    it('is deeply frozen so it cannot be modified at runtime', () => {
        expect(Object.isFrozen(evidenceClips)).toBe(true);
        evidenceClips.forEach((clip) => {
            expect(Object.isFrozen(clip)).toBe(true);
            expect(Object.isFrozen(clip.telemetry)).toBe(true);
        });
    });

    it('contains only JSON-serializable values', () => {
        expect(JSON.parse(JSON.stringify(evidenceClips))).toEqual(evidenceClips);
    });
});
