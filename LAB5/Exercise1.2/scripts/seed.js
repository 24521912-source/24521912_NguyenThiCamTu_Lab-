
import mongoose from 'mongoose';

import { connectDatabase } from '../src/config/database.js';
import { seedReels } from './seed-data.js';

try {
    const connection = await connectDatabase();

    if (connection.name !== 'reels_ex12_dev') {
        throw new Error(
            'Seed script must use the development database.'
        );
    }

    console.log(`Connected to ${connection.name}.`);

    const reels = await seedReels();

    console.table(
        reels.map((reel) => ({
            id: reel._id.toString(),
            title: reel.title,
            fps: reel.fps,
            recoil: reel.verticalRecoilDeg,
            endorsements: reel.endorsements
        }))
    );

    console.log('Seed completed successfully.');
} catch (error) {
    console.error('Seed operation failed.');
    console.error(error.message);

    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
