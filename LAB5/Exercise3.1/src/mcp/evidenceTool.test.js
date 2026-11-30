import { describe, expect, it } from 'vitest';
import { DATASET_NOTICE, evidenceClips } from '../data/evidenceClips';
import { queryClips } from '../services/queryClips';
import {
    EVIDENCE_TOOL_NAME,
    MAX_PLAYER_LENGTH,
    evidenceTool,
    validateEvidenceToolInput,
} from './evidenceTool';

function run(input, options = { signal: new AbortController().signal }) {
    return evidenceTool.execute(input, options);
}

describe('evidenceTool definition', () => {
    it('uses the lecture tool name with a spec-valid format', () => {
        expect(EVIDENCE_TOOL_NAME).toBe('searchEvidenceClips');
        expect(evidenceTool.name).toBe(EVIDENCE_TOOL_NAME);
        expect(evidenceTool.name).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
    });

    it('has a meaningful description', () => {
        expect(evidenceTool.description).toMatch(/FPS telemetry/i);
        expect(evidenceTool.description).toMatch(/handcam/i);
        expect(evidenceTool.description).toMatch(/player/i);
    });

    it('declares an object input schema that requires a player string', () => {
        const { inputSchema } = evidenceTool;

        expect(inputSchema.type).toBe('object');
        expect(inputSchema.required).toEqual(['player']);
        expect(inputSchema.properties.player.type).toBe('string');
        expect(inputSchema.properties.player.maxLength).toBe(MAX_PLAYER_LENGTH);
        expect(inputSchema.additionalProperties).toBe(false);
    });

    it('declares the supported read-only annotation', () => {
        expect(evidenceTool.annotations).toEqual({ readOnlyHint: true });
    });

    it('provides an execute callback', () => {
        expect(typeof evidenceTool.execute).toBe('function');
    });

    it('cannot be modified at runtime', () => {
        expect(Object.isFrozen(evidenceTool)).toBe(true);
        expect(Object.isFrozen(evidenceTool.inputSchema)).toBe(true);
        expect(Object.isFrozen(evidenceTool.annotations)).toBe(true);
    });
});

describe('validateEvidenceToolInput', () => {
    it('accepts a valid player and returns the trimmed value', () => {
        expect(validateEvidenceToolInput({ player: '  NovaStrike ' })).toEqual({
            ok: true,
            player: 'NovaStrike',
        });
    });

    it.each([
        ['undefined input', undefined],
        ['null input', null],
        ['a string instead of an object', 'NovaStrike'],
        ['an array', ['NovaStrike']],
        ['a missing player', {}],
        ['a numeric player', { player: 42 }],
        ['an empty player', { player: '' }],
        ['a whitespace-only player', { player: '   ' }],
        ['an overly long player', { player: 'x'.repeat(MAX_PLAYER_LENGTH + 1) }],
    ])('rejects %s', (_label, input) => {
        const result = validateEvidenceToolInput(input);

        expect(result.ok).toBe(false);
        expect(typeof result.error).toBe('string');
        expect(result.error.length).toBeGreaterThan(0);
    });
});

describe('evidenceTool.execute', () => {
    it('returns matching clips by delegating to queryClips', async () => {
        const result = await run({ player: 'echowarden' });

        expect(result).toEqual({
            player: 'echowarden',
            count: 2,
            clips: queryClips('echowarden'),
            notice: DATASET_NOTICE,
        });
    });

    it('returns an empty list for an unknown player', async () => {
        const result = await run({ player: 'GhostPlayer' });

        expect(result.count).toBe(0);
        expect(result.clips).toEqual([]);
    });

    it('returns a structured error instead of throwing for invalid input', async () => {
        const result = await run({ player: '   ' });

        expect(result).toEqual({ error: expect.any(String) });
        expect(result.error).not.toMatch(/at\s+\S+\s+\(/);
    });

    it('returns a JSON-serializable result', async () => {
        const result = await run({ player: 'nova' });

        expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    });

    it('does not modify the source dataset', async () => {
        const snapshot = structuredClone(evidenceClips);

        const result = await run({ player: 'nova' });
        result.clips[0].title = 'Changed by agent';
        result.clips[0].telemetry.map = 'Changed by agent';

        expect(evidenceClips).toEqual(snapshot);
    });

    it('rejects with the abort reason when the execution signal is aborted', async () => {
        const controller = new AbortController();
        const reason = new Error('Cancelled by agent');
        controller.abort(reason);

        await expect(run({ player: 'nova' }, { signal: controller.signal })).rejects.toBe(
            reason,
        );
    });

    it('works when no options object is provided', async () => {
        const result = await evidenceTool.execute({ player: 'QuietLynx' });

        expect(result.count).toBe(1);
    });
});
