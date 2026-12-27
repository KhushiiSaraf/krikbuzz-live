import mongoose from 'mongoose';

const pendingBallSchema = new mongoose.Schema(
  {
    seq: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ball: { type: Number, required: true },
    runs: { type: Number, required: true },
    isWicket: { type: Boolean, required: true },
    scoreAfter: { type: Number, required: true },
    wicketsAfter: { type: Number, required: true },
    currentOverAfter: { type: Number, required: true },
    currentBallAfter: { type: Number, required: true },
    statusAfter: {
      type: String,
      enum: ['live', 'completed'],
      required: true,
    },
  },
  { _id: false }
);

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
    pendingBall: { type: pendingBallSchema, default: undefined },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model('Match', matchSchema);