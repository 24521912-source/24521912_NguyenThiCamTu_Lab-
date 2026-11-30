import { describe, expect, it } from 'vitest';
import { evidenceClips } from '../data/evidenceClips';
import { queryClips } from './queryClips';

function idsOf(clips) {
    return clips.map((clip) => clip.id);
}

describe('queryClips', () => {
    it('returns every clip for an exact player name', () => {
        expect(idsOf(queryClips('EchoWarden'))).toEqual(['clip-004', 'clip-005']);
    });

    it('matches case-insensitively', () => {
        expect(idsOf(queryClips('echowarden'))).toEqual(['clip-004', 'clip-005']);
        expect(idsOf(queryClips('QUIETLYNX'))).toEqual(['clip-006']);
    });

    it('trims surrounding whitespace', () => {
        expect(idsOf(queryClips('  QuietLynx \t'))).toEqual(['clip-006']);
    });

    it('supports partial player name matching', () => {
        expect(idsOf(queryClips('nova'))).toEqual(['clip-001', 'clip-002', 'clip-003']);
    });

    it('returns no results for empty or whitespace-only queries', () => {
        expect(queryClips('')).toEqual([]);
        expect(queryClips('   ')).toEqual([]);
    });

    it('returns no results for unknown players', () => {
        expect(queryClips('GhostPlayer')).toEqual([]);
    });

    it.each([undefined, null, 42, true, {}, ['NovaStrike']])(
        'returns no results for invalid input %j',
        (input) => {
            expect(queryClips(input)).toEqual([]);
        },
    );

    it('does not modify the source dataset', () => {
        const clips = [
            {
                id: 'clip-900',
                player: 'TestPlayer',
                title: 'Mutable copy',
                source: 'telemetry',
                fps: 120,
                recordedAt: '2026-10-01T00:00:00Z',
                fictional: true,
                telemetry: {
                    map: 'Lab',
                    round: 1,
                    avgFrameTimeMs: 8.3,
                    pingMs: 10,
                    inputLatencyMs: 5,
                },
            },
        ];
        const snapshot = structuredClone(clips);

        const [result] = queryClips('test', clips);
        result.title = 'Changed by caller';
        result.telemetry.map = 'Changed by caller';

        expect(clips).toEqual(snapshot);
    });

    it('returns copies rather than references to source records', () => {
        const [result] = queryClips('QuietLynx');
        const source = evidenceClips.find((clip) => clip.id === 'clip-006');

        expect(result).toEqual(source);
        expect(result).not.toBe(source);
        expect(result.telemetry).not.toBe(source.telemetry);
    });

    it('returns JSON-serializable results', () => {
        const results = queryClips('nova');

        expect(JSON.parse(JSON.stringify(results))).toEqual(results);
    });
});
