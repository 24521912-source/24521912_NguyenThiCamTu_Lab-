
import mongoose from 'mongoose'

const profileSchema = new mongoose.Schema(
  {
    profileId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    age: {
      type: Number,
      required: true,
      min: 18,
      max: 100,
      validate: Number.isInteger,
    },

    occupation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    bio: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    interests: {
      type: [String],
      default: [],
    },

    displayOrder: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isInteger,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
)

const Profile = mongoose.model('Profile', profileSchema)

export default Profile
