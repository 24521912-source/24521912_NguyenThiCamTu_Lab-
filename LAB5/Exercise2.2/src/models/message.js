import mongoose from 'mongoose';

export const ROOM_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export const DEFAULT_ROLE = 'member';

export const MESSAGE_LIMITS = {
    senderUid: 128,
    senderName: 100,
    role: 32,
    text: 2000
};

const messageSchema = new mongoose.Schema(
    {
        roomId: {
            type: String,
            required: [true, 'roomId is required.'],
            trim: true,
            match: [
                ROOM_ID_PATTERN,
                'roomId must be 1-64 letters, digits, underscores or hyphens and start with a letter or digit.'
            ]
        },
        senderUid: {
            type: String,
            required: [true, 'senderUid is required.'],
            trim: true,
            maxlength: [MESSAGE_LIMITS.senderUid, 'senderUid is too long.']
        },
        senderName: {
            type: String,
            required: [true, 'senderName is required.'],
            trim: true,
            maxlength: [MESSAGE_LIMITS.senderName, 'senderName is too long.']
        },
        role: {
            type: String,
            required: [true, 'role is required.'],
            trim: true,
            default: DEFAULT_ROLE,
            maxlength: [MESSAGE_LIMITS.role, 'role is too long.']
        },
        text: {
            type: String,
            required: [true, 'text is required.'],
            trim: true,
            maxlength: [MESSAGE_LIMITS.text, `text must be at most ${MESSAGE_LIMITS.text} characters.`]
        }
    },
    {
        timestamps: true
    }
);

export const Message = mongoose.model('Message', messageSchema);
