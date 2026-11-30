import mongoose from 'mongoose';

const UNSUPPORTED_DEPLOYMENT_MESSAGE =
    'MongoDB must run as a replica set or sharded cluster to support Change Streams.';

export function supportsChangeStreams(hello) {
    return Boolean(hello?.setName) || hello?.msg === 'isdbgrid';
}

export async function connectDatabase(uri, {
    mongooseInstance = mongoose,
    serverSelectionTimeoutMS = 5000
} = {}) {
    await mongooseInstance.connect(uri, {
        serverSelectionTimeoutMS
    });

    try {
        const hello = await mongooseInstance.connection.db
            .admin()
            .command({ hello: 1 });

        if (!supportsChangeStreams(hello)) {
            throw new Error(UNSUPPORTED_DEPLOYMENT_MESSAGE);
        }

        return mongooseInstance.connection;
    } catch (error) {
        await mongooseInstance.disconnect();
        throw error;
    }
}

export async function disconnectDatabase({
    mongooseInstance = mongoose
} = {}) {
    await mongooseInstance.disconnect();
}
