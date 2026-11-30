import express from 'express';
import { createMessagesRouter } from './routes/messages.js';

export function createApp({ requireAuth, createMessage, logger = console } = {}) {
    const app = express();

    app.use(express.json({
        limit: '16kb'
    }));

    app.get('/health', (req, res) => {
        res.status(200).json({
            status: 'ok'
        });
    });

    if (requireAuth) {
        app.use('/api/messages', createMessagesRouter({ requireAuth, createMessage }));
    }

    app.use((req, res) => {
        res.status(404).json({ error: 'Not found.' });
    });

    app.use((error, req, res, next) => {
        if (error?.type === 'entity.parse.failed') {
            return res.status(400).json({ error: 'Malformed JSON body.' });
        }

        if (error?.type === 'entity.too.large') {
            return res.status(413).json({ error: 'Request body is too large.' });
        }

        logger.error('Unexpected request error:', error?.message);

        return res.status(500).json({ error: 'Internal server error.' });
    });

    return app;
}
