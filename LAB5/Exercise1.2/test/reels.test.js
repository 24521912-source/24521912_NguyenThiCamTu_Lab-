
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';
import EvidenceReel from '../src/models/EvidenceReel.js';

const reelId = '507f1f77bcf86cd799439011';

const endpoint = `/api/v2/reels/${reelId}/endorse`;

function createMockReel(endorsements) {
    return {
        _id: reelId,
        title: 'Demo Evidence Reel',
        videoUrl: 'https://example.com/demo.mp4',
        fps: 60,
        verticalRecoilDeg: 2.5,
        endorsements
    };
}

test('increments endorsements from zero using the atomic update contract', async (t) => {
    const updatedReel = createMockReel(1);

    const updateMock = t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => updatedReel
    );

    const response = await request(app)
        .patch(endpoint);

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, updatedReel);

    assert.equal(updateMock.mock.callCount(), 1);

    assert.deepEqual(
        updateMock.mock.calls[0].arguments,
        [
            reelId,
            { $inc: { endorsements: 1 } },
            { new: true, runValidators: true }
        ]
    );
});

test('returns the updated reel with existing endorsements', async (t) => {
    const updatedReel = createMockReel(11);

    t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => updatedReel
    );

    const response = await request(app)
        .patch(endpoint);

    assert.equal(response.status, 200);
    assert.equal(response.body.endorsements, 11);
});

test('allows repeated independent endorsement requests', async (t) => {
    let endorsements = 0;

    const updateMock = t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => {
            endorsements += 1;

            return createMockReel(endorsements);
        }
    );

    const firstResponse = await request(app)
        .patch(endpoint);

    const secondResponse = await request(app)
        .patch(endpoint);

    assert.equal(firstResponse.status, 200);
    assert.equal(firstResponse.body.endorsements, 1);

    assert.equal(secondResponse.status, 200);
    assert.equal(secondResponse.body.endorsements, 2);

    assert.equal(updateMock.mock.callCount(), 2);
});

test('returns HTTP 404 when the reel does not exist', async (t) => {
    t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => null
    );

    const response = await request(app)
        .patch(endpoint);

    assert.equal(response.status, 404);

    assert.deepEqual(response.body, {
        message: 'Reel not found.'
    });
});

test('ignores client-supplied endorsement amounts', async (t) => {
    const updateMock = t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => createMockReel(1)
    );

    const response = await request(app)
        .patch(endpoint)
        .send({
            endorsements: 1000,
            increment: 1000
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.endorsements, 1);

    assert.equal(updateMock.mock.callCount(), 1);

    assert.deepEqual(
        updateMock.mock.calls[0].arguments[1],
        { $inc: { endorsements: 1 } }
    );
});

const invalidIds = [
    'invalid-id',
    '123',
    'abcdefghijkl',
    'zzzzzzzzzzzzzzzzzzzzzzzz'
];

for (const invalidId of invalidIds) {
    test(`returns HTTP 400 for malformed ObjectId: ${invalidId}`, async (t) => {
        const updateMock = t.mock.method(
            EvidenceReel,
            'findByIdAndUpdate',
            async () => null
        );

        const response = await request(app)
            .patch(`/api/v2/reels/${invalidId}/endorse`);

        assert.equal(response.status, 400);

        assert.deepEqual(response.body, {
            message: 'Invalid reel ID.'
        });

        assert.equal(updateMock.mock.callCount(), 0);
    });
}

test('returns HTTP 500 when the database operation fails', async (t) => {
    const updateMock = t.mock.method(
        EvidenceReel,
        'findByIdAndUpdate',
        async () => {
            throw new Error('Simulated database failure.');
        }
    );

    const response = await request(app)
        .patch(endpoint);

    assert.equal(response.status, 500);

    assert.deepEqual(response.body, {
        message: 'Internal server error.'
    });

    assert.equal(updateMock.mock.callCount(), 1);

    assert.equal(response.body.stack, undefined);

    assert.doesNotMatch(
        response.text,
        /Simulated database failure/
    );
});
