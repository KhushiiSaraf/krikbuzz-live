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
    score: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    currentOver: { type: Number, default: 0 },
    currentBall: { type: Number, default: 0 },
    nextSeq: { type: Number, default: 1 },
    },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model('Match', matchSchema);