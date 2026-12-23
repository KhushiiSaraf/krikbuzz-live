import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    teamA: {
      type: String,
      required: true,
      trim: true,
    },

    teamB: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed'],
      default: 'upcoming',
    },

    currentInnings: {
      type: Number,
      default: 1,
    },

    totalOvers: {
      type: Number,
      default: 20,
    },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model('Match', matchSchema);