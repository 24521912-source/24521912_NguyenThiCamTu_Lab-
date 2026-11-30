import { Message } from './models/message.js';

export const INSERT_ONLY_PIPELINE = [{ $match: { operationType: 'insert' } }];

// One watcher per server process. The MongoDB driver resumes automatically
// after resumable errors; a non-resumable error is reported through onFatalError
// so the server can shut down instead of silently losing realtime delivery.
export function createMessageWatcher({
    broadcast,
    openStream = () => Message.watch(INSERT_ONLY_PIPELINE),
    onFatalError = () => {},
    logger = console
}) {
    let stream = null;
    let readyPromise = null;
    let closing = false;
    let stopWaiting = () => {};

    async function handleChange(change) {
        const doc = change?.fullDocument;

        if (!doc) {
            logger.warn('Ignoring change event without fullDocument.');
            return;
        }

        try {
            await broadcast(doc);
        } catch (error) {
            // A saved message is not proof of delivery: log and keep watching.
            logger.error(`Broadcast failed for message ${doc._id?.toString()}:`, error?.message);
        }
    }

    function handleError(error) {
        if (closing) {
            return;
        }

        logger.error('Message change stream failed:', error?.message);
        onFatalError(error);
    }

    function start() {
        if (readyPromise) {
            return readyPromise;
        }

        stream = openStream();
        stream.on('change', handleChange);
        stream.on('error', handleError);

        // The first resume token arrives once the server has opened the cursor.
        readyPromise = new Promise((resolve, reject) => {
            const onInit = () => {
                stopWaiting();
                resolve();
            };
            const onStartupError = (error) => {
                stopWaiting();
                reject(error);
            };

            stopWaiting = () => {
                stream.off('resumeTokenChanged', onInit);
                stream.off('error', onStartupError);
            };

            stream.once('resumeTokenChanged', onInit);
            stream.once('error', onStartupError);
        });

        // Callers that await start() still receive the rejection.
        readyPromise.catch(() => {});

        return readyPromise;
    }

    async function close() {
        if (!stream || closing) {
            return;
        }

        closing = true;
        stopWaiting();
        stream.off('change', handleChange);
        await stream.close();
        stream.off('error', handleError);
    }

    return {
        start,
        close,
        handleChange,
        get isStarted() {
            return stream !== null;
        }
    };
}
