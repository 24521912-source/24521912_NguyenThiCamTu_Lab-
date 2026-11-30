
import EvidenceReel from '../src/models/EvidenceReel.js';

export const SEED_REELS = [
    {
        _id: '507f1f77bcf86cd799439091',
        title: 'Controlled Spray Test',
        videoUrl: 'https://example.com/videos/controlled-spray.mp4',
        fps: 60,
        verticalRecoilDeg: 2.5,
        endorsements: 0
    },
    {
        _id: '507f1f77bcf86cd799439092',
        title: 'Vertical Recoil Analysis',
        videoUrl: 'https://example.com/videos/vertical-recoil.mp4',
        fps: 120,
        verticalRecoilDeg: 4.2,
        endorsements: 10
    },
    {
        _id: '507f1f77bcf86cd799439093',
        title: 'Precision Tracking Demo',
        videoUrl: 'https://example.com/videos/precision-tracking.mp4',
        fps: 60,
        verticalRecoilDeg: 1.8,
        endorsements: 25
    }
];

export async function seedReels(reels = SEED_REELS) {
    const results = [];

    for (const reel of reels) {
        const now = new Date();

        const seededReel = await EvidenceReel.findOneAndUpdate(
            { _id: reel._id },
            {
                $setOnInsert: {
                    ...reel,
                    createdAt: now,
                    updatedAt: now
                }
            },
            {
                upsert: true,
                new: true,
                runValidators: true,
                setDefaultsOnInsert: true,
                timestamps: false
            }
        ).lean();

        results.push(seededReel);
    }

    return results;
}
