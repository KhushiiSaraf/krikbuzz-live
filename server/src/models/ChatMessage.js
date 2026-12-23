import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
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
  text: {
    type: String,
    required: true,
    trim: true,
  },
}, { timestamps: true });

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);