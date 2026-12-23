import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  matchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Match',
    required: true,
  },
  innings: { type: Number, required: true },
  over: { type: Number, required: true },
  bucket: {
    type: String,
    enum: ['0-5', '6-10', '11+'],
    required: true,
  },
  points: { type: Number, default: 0 },
}, { timestamps: true });

export const Prediction = mongoose.model('Prediction', predictionSchema);