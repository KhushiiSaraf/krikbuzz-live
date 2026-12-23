import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema({
  matchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Match',
    required: true,
  },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  ball: { type: Number, required: true },
  runs: { type: Number, default: 0 },
  extras: { type: Number, default: 0 },
  isWicket: { type: Boolean, default: false },
  commentary: { type: String, default: '' },
  seq: { type: Number, required: true },
}, { timestamps: true });

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const Ball = mongoose.model('Ball', ballSchema);