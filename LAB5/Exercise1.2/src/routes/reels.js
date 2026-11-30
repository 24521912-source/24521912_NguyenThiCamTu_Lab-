
import express from 'express';
import mongoose from 'mongoose';

import EvidenceReel from '../models/EvidenceReel.js';

const router = express.Router();

router.patch('/:id/endorse', async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({
            message: 'Invalid reel ID.'
        });
    }

    const updatedReel = await EvidenceReel.findByIdAndUpdate(
        id,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true }
    );

    if (!updatedReel) {
        return res.status(404).json({
            message: 'Reel not found.'
        });
    }

    return res.status(200).json(updatedReel);
});

export default router;
