
import express from 'express';

import reelsRouter from './routes/reels.js';

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok'
    });
});

app.use('/api/v2/reels', reelsRouter);

app.use((req, res) => {
    res.status(404).json({
        message: 'Route not found.'
    });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            message: 'Invalid JSON body.'
        });
    }

    return res.status(500).json({
        message: 'Internal server error.'
    });
});

export default app;
