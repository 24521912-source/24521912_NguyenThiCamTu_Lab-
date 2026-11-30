
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { connectDatabase } from '../src/config/database.js';
import EvidenceReel from '../src/models/EvidenceReel.js';
import { seedReels } from '../scripts/seed-data.js';

before(async () => {
    const connection = await connectDatabase();

    assert.equal(
        connection.name,
        'reels_ex12_test',
        'Seed tests must use the test database.'
    );
});

after(async () => {
    await mongoose.disconnect();
});

test('seeding is repeatable and preserves existing endorsements', async () => {
    const id = new mongoose.Types.ObjectId().toString();

    const fixtures = [
        {
            _id: id,
            title: `Seed Test Reel ${id}`,
            videoUrl: 'https://example.com/seed-test.mp4',
            fps: 60,
            verticalRecoilDeg: 2.5,
            endorsements: 0
        }
    ];

    try {
        const firstResult = await seedReels(fixtures);

        assert.equal(firstResult.length, 1);
        assert.equal(firstResult[0].endorsements, 0);

        await EvidenceReel.findByIdAndUpdate(
            id,
            { $inc: { endorsements: 5 } }
        );

        const secondResult = await seedReels(fixtures);

        assert.equal(secondResult.length, 1);
        assert.equal(secondResult[0].endorsements, 5);

        const documentCount = await EvidenceReel.countDocuments({
            title: fixtures[0].title
        });

        assert.equal(documentCount, 1);

        const persistedReel = await EvidenceReel
            .findById(id)
            .lean();

        assert.ok(persistedReel);
        assert.equal(persistedReel.endorsements, 5);
    } finally {
        await EvidenceReel.deleteOne({ _id: id });
    }
});
