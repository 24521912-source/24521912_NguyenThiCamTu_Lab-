import { Router } from 'express';
import { DEFAULT_ROLE, Message } from '../models/message.js';

function badRequest(res, error, details) {
    return res.status(400).json(details ? { error, details } : { error });
}

function validationDetails(error) {
    return Object.values(error.errors).map((fieldError) => ({
        field: fieldError.path,
        message: fieldError.message
    }));
}

export function createMessagesRouter({
    requireAuth,
    createMessage = (fields) => Message.create(fields)
}) {
    const router = Router();

    router.post('/', requireAuth, async (req, res) => {
        const { roomId, text } = req.body ?? {};

        if (typeof roomId !== 'string' || typeof text !== 'string') {
            return badRequest(res, 'roomId and text must be strings.');
        }

        let message;

        try {
            // Identity and role come from the server, never from the request body.
            message = await createMessage({
                roomId,
                text,
                senderUid: req.user.uid,
                senderName: req.user.name,
                role: DEFAULT_ROLE
            });
        } catch (error) {
            if (error?.name === 'ValidationError') {
                return badRequest(res, 'Invalid message.', validationDetails(error));
            }

            throw error;
        }

        // No Pusher call here: the Change Stream is the only broadcaster.
        return res.status(201).json({
            _id: message._id.toString(),
            roomId: message.roomId,
            text: message.text,
            senderName: message.senderName,
            role: message.role,
            createdAt: message.createdAt
        });
    });

    return router;
}
