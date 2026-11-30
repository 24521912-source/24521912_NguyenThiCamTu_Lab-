
import mongoose from 'mongoose';
import assert from 'node:assert/strict';

import { connectDatabase } from '../src/config/database.js';
import EvidenceReel from '../src/models/EvidenceReel.js';

const REQUEST_COUNT = 50;
const port = Number(process.env.PORT ?? 3000);
const baseUrl = `http://localhost:${port}`;

let reel;

try {
    const connection = await connectDatabase();

    assert.equal(
        connection.name,
        'reels_ex12_dev',
        'Manual verification must use the development database.'
    );

    reel = await EvidenceReel.create({
        title: 'Manual Concurrency Demo',
        videoUrl: 'https://example.com/demo.mp4',
        fps: 60,
        verticalRecoilDeg: 2.5,
        endorsements: 0
    });

    const endpoint =
        `${baseUrl}/api/v2/reels/${reel.id}/endorse`;

    console.log(`Reel ID: ${reel.id}`);
    console.log(`Initial endorsements: ${reel.endorsements}`);
    console.log(`Sending ${REQUEST_COUNT} concurrent requests...`);

    const startedAt = performance.now();

    const results = await Promise.allSettled(
        Array.from({ length: REQUEST_COUNT }, async () => {
            const response = await fetch(endpoint, {
                method: 'PATCH',
                signal: AbortSignal.timeout(15000)
            });

            return {
                status: response.status,
                body: await response.json()
            };
        })
    );

    const elapsed = performance.now() - startedAt;

    const successfulRequests = results.filter(
        (result) =>
            result.status === 'fulfilled' &&
            result.value.status === 200
    ).length;

    const failedRequests = REQUEST_COUNT - successfulRequests;

    const persistedReel = await EvidenceReel
        .findById(reel.id)
        .lean();

    assert.ok(persistedReel);

    const expectedEndorsements =
        reel.endorsements + successfulRequests;

    console.table({
        'Total requests': REQUEST_COUNT,
        'Successful requests': successfulRequests,
        'Failed requests': failedRequests,
        'Initial endorsements': reel.endorsements,
        'Expected endorsements': expectedEndorsements,
        'Actual endorsements': persistedReel.endorsements,
        'Elapsed time (ms)': Math.round(elapsed)
    });

    assert.equal(failedRequests, 0);

    assert.equal(
        persistedReel.endorsements,
        expectedEndorsements
    );

    console.log('PASS: All concurrent endorsements were preserved.');
} catch (error) {
    console.error('FAIL: Concurrency verification failed.');
    console.error(error.message);

    process.exitCode = 1;
} finally {
    try {
        if (reel) {
            await EvidenceReel.deleteOne({
                _id: reel.id
            });
        }
    } finally {
        await mongoose.disconnect();
    }
}
