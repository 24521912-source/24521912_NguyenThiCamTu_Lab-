
import mongoose from 'mongoose'

export const SWIPE_ACTIONS = Object.freeze([
  'LIKE',
  'PASS',
  'SUPER_LIKE',
])

const swipeSchema = new mongoose.Schema(
  {
    actionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100,
      immutable: true,
    },

    sessionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      immutable: true,
    },

    profileId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      immutable: true,
    },

    action: {
      type: String,
      required: true,
      enum: SWIPE_ACTIONS,
      immutable: true,
    },

    sequence: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
      immutable: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

swipeSchema.index(
  { sessionId: 1, profileId: 1 },
  { unique: true }
)

swipeSchema.index(
  { sessionId: 1, sequence: 1 },
  { unique: true }
)

const Swipe = mongoose.model('Swipe', swipeSchema)

export default Swipe
