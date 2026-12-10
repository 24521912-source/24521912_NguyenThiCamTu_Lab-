import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

import {
  connectDatabase,
  closeDatabase,
} from '../src/config/database.js';

import { ROOM_IDS } from '../src/constants/rooms.js';

import { Message } from '../src/models/Message.js';

import {
  serializeMessage,
} from '../src/utils/serializeMessage.js';

const TEST_URI =
  'mongodb://127.0.0.1:27020/homework3_chat_test' +
  '?replicaSet=hw3rs&directConnection=true';

async function verifyDatabase() {
  let stream;
  let timeout;

  const probeUid = `verification-${randomUUID()}`;

  const firstMessageId = new mongoose.Types.ObjectId();
  const secondMessageId = new mongoose.Types.ObjectId();

  try {
    const connection = await connectDatabase(TEST_URI);

    await Message.init();

    const hello = await connection.db.command({
      hello: 1,
    });

    assert.equal(hello.setName, 'hw3rs');
    assert.equal(hello.isWritablePrimary, true);

    console.log(
      'PASS: MongoDB replica set has a writable primary.',
    );

    const operationTime =
      hello.operationTime ||
      hello.$clusterTime?.clusterTime;

    assert.ok(
      operationTime,
      'MongoDB operation time is unavailable.',
    );

    stream = Message.watch(
      [
        {
          $match: {
            operationType: 'insert',
            'fullDocument.roomId': ROOM_IDS[0],
            'fullDocument.senderUid': probeUid,
          },
        },
      ],
      {
        startAtOperationTime: operationTime,
      },
    );

    const eventPromise = new Promise(
      (resolve, reject) => {
        timeout = setTimeout(() => {
          reject(
            new Error(
              'Change Stream did not receive an event.',
            ),
          );
        }, 15000);

        stream.once('change', resolve);
        stream.on('error', reject);
      },
    );

    const writePromise = (async () => {
      await Message.create({
        _id: firstMessageId,
        roomId: ROOM_IDS[1],
        senderUid: probeUid,
        senderName: 'Verification User',
        text: 'Message from the other room.',
      });

      return Message.create({
        _id: secondMessageId,
        roomId: ROOM_IDS[0],
        senderUid: probeUid,
        senderName: 'Verification User',
        text: 'Change Stream verification message.',
      });
    })();

    const [writeResult, eventResult] =
      await Promise.allSettled([
        writePromise,
        eventPromise,
      ]);

    if (writeResult.status === 'rejected') {
      throw writeResult.reason;
    }

    if (eventResult.status === 'rejected') {
      throw eventResult.reason;
    }

    const savedMessage = writeResult.value;
    const event = eventResult.value;

    assert.equal(
      event.operationType,
      'insert',
    );

    assert.equal(
      String(event.documentKey._id),
      String(savedMessage._id),
    );

    assert.equal(
      event.fullDocument.roomId,
      ROOM_IDS[0],
    );

    console.log(
      'PASS: A real insert produced a scoped Change Stream event.',
    );

    const persistedMessage = await Message.findById(
      savedMessage._id,
    ).lean();

    assert.ok(persistedMessage);

    assert.equal(
      persistedMessage.text,
      'Change Stream verification message.',
    );

    console.log(
      'PASS: The inserted message was persisted.',
    );

    const firstRoomMessages = await Message.find({
      senderUid: probeUid,
      roomId: ROOM_IDS[0],
    }).lean();

    const secondRoomMessages = await Message.find({
      senderUid: probeUid,
      roomId: ROOM_IDS[1],
    }).lean();

    assert.equal(firstRoomMessages.length, 1);
    assert.equal(secondRoomMessages.length, 1);

    assert.equal(
      String(firstRoomMessages[0]._id),
      String(secondMessageId),
    );

    assert.equal(
      String(secondRoomMessages[0]._id),
      String(firstMessageId),
    );

    console.log(
      'PASS: Messages remain isolated by room.',
    );

    const serialized = serializeMessage(
      event.fullDocument,
    );

    assert.equal(
      serialized._id,
      String(savedMessage._id),
    );

    assert.equal(
      serialized.roomId,
      ROOM_IDS[0],
    );

    console.log(
      'PASS: The event uses the expected message format.',
    );
  } finally {
    clearTimeout(timeout);

    try {
      if (stream) {
        await stream.close();

        console.log('Change Stream closed.');
      }
    } finally {
      try {
        if (mongoose.connection.readyState === 1) {
          await Message.deleteMany({
            _id: {
              $in: [
                firstMessageId,
                secondMessageId,
              ],
            },
          });

          console.log(
            'Verification messages cleaned up.',
          );
        }
      } finally {
        await closeDatabase();
      }
    }
  }
}

try {
  await verifyDatabase();

  console.log(
    'All database verification checks passed.',
  );
} catch (error) {
  console.error(
    `Database verification failed: ${error.message}`,
  );

  process.exitCode = 1;
}