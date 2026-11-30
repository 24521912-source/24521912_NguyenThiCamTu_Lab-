
import { test } from 'node:test';
import assert from 'node:assert/strict';

import EvidenceReel from '../src/models/EvidenceReel.js';

function createValidReel(overrides = {}) {
    return new EvidenceReel({
        title: 'Demo Evidence Reel',
        videoUrl: 'https://example.com/demo.mp4',
        verticalRecoilDeg: 2.5,
        ...overrides
    });
}

test('defines the expected schema field types', () => {
    const schema = EvidenceReel.schema;

    assert.equal(schema.path('title').instance, 'String');
    assert.equal(schema.path('videoUrl').instance, 'String');
    assert.equal(schema.path('fps').instance, 'Number');
    assert.equal(schema.path('verticalRecoilDeg').instance, 'Number');
    assert.equal(schema.path('endorsements').instance, 'Number');

    assert.equal(schema.path('likes'), undefined);
});

test('defaults fps to 60 and endorsements to 0', async () => {
    const reel = createValidReel();

    await reel.validate();

    assert.equal(reel.fps, 60);
    assert.equal(reel.endorsements, 0);
    assert.equal(typeof reel.endorsements, 'number');
});

test('trims the reel title', async () => {
    const reel = createValidReel({
        title: '   Demo Reel   '
    });

    await reel.validate();

    assert.equal(reel.title, 'Demo Reel');
});

test('preserves valid custom numeric values', async () => {
    const reel = createValidReel({
        fps: 120,
        verticalRecoilDeg: 3.5,
        endorsements: 10
    });

    await reel.validate();

    assert.equal(reel.fps, 120);
    assert.equal(reel.verticalRecoilDeg, 3.5);
    assert.equal(reel.endorsements, 10);
});

test('rejects missing required fields', async () => {
    const requiredFields = [
        'title',
        'videoUrl',
        'verticalRecoilDeg'
    ];

    for (const field of requiredFields) {
        const reel = createValidReel({
            [field]: undefined
        });

        await assert.rejects(
            () => reel.validate(),
            (error) => {
                return error.name === 'ValidationError'
                    && error.errors[field]?.kind === 'required';
            }
        );
    }
});

test('rejects a null fps value', async () => {
    const reel = createValidReel({
        fps: null
    });

    await assert.rejects(
        () => reel.validate(),
        (error) => {
            return error.name === 'ValidationError'
                && error.errors.fps?.kind === 'required';
        }
    );
});

test('rejects negative endorsements', async () => {
    const reel = createValidReel({
        endorsements: -1
    });

    await assert.rejects(
        () => reel.validate(),
        (error) => {
            return error.name === 'ValidationError'
                && error.errors.endorsements?.kind === 'min';
        }
    );
});

test('rejects a non-numeric endorsement value', async () => {
    const reel = createValidReel({
        endorsements: 'invalid'
    });

    await assert.rejects(
        () => reel.validate(),
        (error) => {
            return error.name === 'ValidationError'
                && error.errors.endorsements?.name === 'CastError';
        }
    );
});

test('rejects a whitespace-only title', async () => {
    const reel = createValidReel({
        title: '   '
    });

    await assert.rejects(
        () => reel.validate(),
        (error) => {
            return error.name === 'ValidationError'
                && error.errors.title?.kind === 'required';
        }
    );
});

test('enables automatic timestamps', () => {
    const schema = EvidenceReel.schema;

    assert.equal(schema.options.timestamps, true);
    assert.equal(schema.path('createdAt').instance, 'Date');
    assert.equal(schema.path('updatedAt').instance, 'Date');
});

test('defines the required compound index', () => {
    const indexes = EvidenceReel.schema.indexes();

    const compoundIndex = indexes.find(([fields]) => {
        const keys = Object.keys(fields);

        return keys.length === 2
            && keys[0] === 'createdAt'
            && keys[1] === 'endorsements'
            && fields.createdAt === -1
            && fields.endorsements === -1;
    });

    assert.ok(
        compoundIndex,
        'The required compound index must exist.'
    );
});
