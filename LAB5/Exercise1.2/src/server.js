
import mongoose from 'mongoose';
import { once } from 'node:events';

import app from './app.js';
import { connectDatabase } from './config/database.js';

const port = Number(process.env.PORT ?? 3000);

async function startServer() {
    try {
        await connectDatabase();

        console.log('MongoDB connection established.');

        const server = app.listen(port);

        await once(server, 'listening');

        console.log(
            `Server is running on http://localhost:${port}`
        );
    } catch {
        console.error(
            'Failed to start server. Check MONGODB_URI and PORT.'
        );

        await mongoose.disconnect().catch(() => {});

        process.exitCode = 1;
    }
}

await startServer();
