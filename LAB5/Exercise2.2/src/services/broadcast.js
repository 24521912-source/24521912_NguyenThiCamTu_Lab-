import { ROOM_ID_PATTERN } from '../models/message.js';

export const CHAT_EVENT = 'chat-message';

export function toChatEvent(doc) {
    const isValid = doc?._id != null
        && typeof doc.roomId === 'string'
        && ROOM_ID_PATTERN.test(doc.roomId)
        && typeof doc.text === 'string'
        && typeof doc.senderName === 'string'
        && doc.createdAt != null;

    if (!isValid) {
        return null;
    }

    return {
        channel: `room-${doc.roomId}`,
        event: CHAT_EVENT,
        payload: {
            _id: doc._id.toString(),
            text: doc.text,
            senderName: doc.senderName,
            createdAt: new Date(doc.createdAt).toISOString()
        }
    };
}

export async function broadcastMessage(pusher, doc) {
    const chatEvent = toChatEvent(doc);

    if (!chatEvent) {
        throw new Error('Cannot broadcast an invalid message document.');
    }

    await pusher.trigger(chatEvent.channel, chatEvent.event, chatEvent.payload);

    return chatEvent;
}
