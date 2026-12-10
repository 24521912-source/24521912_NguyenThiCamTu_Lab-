import { setTimeout as delay } from 'node:timers/promises';

import {
  ROOM_IDS,
  isValidRoomId,
} from '../constants/rooms.js';

import {
  MESSAGE_EVENT,
  getRoomChannel,
} from '../constants/realtime.js';

import {
  serializeMessage,
} from '../utils/serializeMessage.js';

export function buildStreamPipeline() {
  return [
    {
      $match: {
        operationType: 'insert',
        'fullDocument.roomId': {
          $in: [...ROOM_IDS],
        },
      },
    },
  ];
}

export function buildMessageEvent(change) {
  if (
    change?.operationType !== 'insert' ||
    !isValidRoomId(change.fullDocument?.roomId)
  ) {
    return null;
  }

  const message = serializeMessage(
    change.fullDocument,
  );

  const data =
    Buffer.byteLength(JSON.stringify(message), 'utf8') > 9500
      ? {
          _id: message._id,
          roomId: message.roomId,
          historyRequired: true,
        }
      : message;

  return {
    channel: getRoomChannel(message.roomId),
    event: MESSAGE_EVENT,
    data,
  };
}

export function createMessageStream({
  watch,
  publish,
  getOperationTime,
  retryDelay = 2000,
}) {
  let task = null;
  let controller = null;
  let current = null;

  function closeEntry(entry) {
    if (!entry) {
      return Promise.resolve();
    }

    if (!entry.closing) {
      entry.closing = Promise.resolve().then(
        () => entry.stream.close(),
      );
    }

    return entry.closing;
  }

  async function run(signal, initialOperationTime) {
    let operationTime = initialOperationTime;

    while (!signal.aborted) {
      let entry = null;

      try {
        if (!operationTime) {
          operationTime = await getOperationTime();
        }

        if (signal.aborted) {
          break;
        }

        entry = {
          stream: watch(buildStreamPipeline(), {
            startAtOperationTime: operationTime,
            maxAwaitTimeMS: 1000,
          }),
          closing: null,
        };

        current = entry;

        console.log('Message Change Stream opened.');

        while (!signal.aborted) {
          const change = await entry.stream.next();

          if (signal.aborted) {
            break;
          }

          try {
            const event = buildMessageEvent(change);

            if (event) {
              await publish(
                event.channel,
                event.event,
                event.data,
              );

              console.log(
                `Message broadcast: ${event.channel}`,
              );
            }
          } catch {
            console.error(
              'Message broadcast failed. History recovery may be required.',
            );
          }
        }
      } catch {
        if (!signal.aborted) {
          console.error(
            'Message Change Stream interrupted. Reconnecting.',
          );
        }
      }

      try {
        await closeEntry(entry);
      } catch {
        console.error(
          'Change Stream cleanup failed. Watcher stopped.',
        );

        break;
      }

      if (current === entry) {
        current = null;
      }

      operationTime = null;

      if (!signal.aborted) {
        try {
          await delay(
            retryDelay,
            undefined,
            { signal },
          );
        } catch {
          break;
        }
      }
    }
  }

  function start(operationTime) {
    if (task) {
      return;
    }

    controller = new AbortController();

    task = run(
      controller.signal,
      operationTime,
    ).finally(() => {
      task = null;
      controller = null;
      current = null;
    });
  }

  async function stop() {
    if (!task) {
      return;
    }

    const runningTask = task;

    controller.abort();

    try {
      await closeEntry(current);
    } finally {
      await runningTask;
    }

    console.log('Message Change Stream stopped.');
  }

  return {
    start,
    stop,
  };
}