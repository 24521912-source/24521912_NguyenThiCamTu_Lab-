
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

import app from '../src/app.js';
import { connectDatabase } from '../src/config/database.js';
import EvidenceReel from '../src/models/EvidenceReel.js';

const REQUEST_COUNT = 50;
const TEST_DATABASE = 'reels_ex12_test';

before(async () => {
    const connection = await connectDatabase();

    assert.equal(
        connection.name,
        TEST_DATABASE,
        'Concurrency tests must use the test database.'
    );
});

after(async () => {
    await mongoose.disconnect();
});

test('preserves all endorsements during 50 concurrent requests', async () => {
    const reel = await EvidenceReel.create({
        title: 'Concurrency Test Reel',
        videoUrl: 'https://example.com/concurrency.mp4',
        fps: 60,
        verticalRecoilDeg: 2.5,
        endorsements: 0
    });

    try {
        const endpoint = `/api/v2/reels/${reel.id}/endorse`;

        const responses = await Promise.all(
            Array.from(
                { length: REQUEST_COUNT },
                () => request(app).patch(endpoint)
            )
        );

        const successfulResponses = responses.filter(
            (response) => response.status === 200
        );

        const persistedReel = await EvidenceReel
            .findById(reel.id)
            .lean();

        assert.ok(persistedReel);

        assert.equal(
            persistedReel.endorsements,
            reel.endorsements + successfulResponses.length,
            'The database count must match successful requests.'
        );

        assert.equal(
            successfulResponses.length,
            REQUEST_COUNT,
            'Every endorsement request must succeed.'
        );

        for (const response of successfulResponses) {
            assert.equal(response.body._id, reel.id);
        }

        const returnedCounts = successfulResponses
            .map((response) => response.body.endorsements)
            .sort((a, b) => a - b);

        const expectedCounts = Array.from(
            { length: REQUEST_COUNT },
            (_, index) => index + 1
        );

        assert.deepEqual(returnedCounts, expectedCounts);

        console.log(`Concurrent requests: ${REQUEST_COUNT}`);
        console.log(`Successful requests: ${successfulResponses.length}`);
        console.log(`Final endorsements: ${persistedReel.endorsements}`);
    } finally {
        await EvidenceReel.deleteOne({
            _id: reel.id
        });
    }
});
