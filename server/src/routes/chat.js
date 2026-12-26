import express from 'express';
import mongoose from 'mongoose';
import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { authenticateToken } from '../middleware/auth.js';
import { broadcastToMatch } from '../websocket.js';
import { moderateMessage } from '../services/moderation.js';

const router = express.Router();

// Track message timestamps for rate limiting
const userMessageTimestamps = new Map();

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { matchId, text } = req.body;

    if (!matchId || !text?.trim()) {
      return res.status(400).json({
        message: 'Match ID and message text are required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({ message: 'Invalid match ID' });
    }

    if (text.trim().length > 500) {
      return res.status(400).json({
        message: 'Message cannot exceed 500 characters',
      });
    }

    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    // Rate limit: maximum 5 messages in 10 seconds
    const userId = req.user.userId;
    const now = Date.now();

    const recentMessages = (
      userMessageTimestamps.get(userId) || []
    ).filter((timestamp) => now - timestamp < 10000);

    if (recentMessages.length >= 5) {
      return res.status(429).json({
        message: 'Too many messages. Please wait a few seconds.',
      });
    }

    recentMessages.push(now);
    userMessageTimestamps.set(userId, recentMessages);

    // AI moderation: check message before saving
    const isAllowed = await moderateMessage(text.trim());

    if (!isAllowed) {
      return res.status(422).json({
        message: 'Your message was blocked by AI moderation.',
      });
    }

    // Save message
    const chatMessage = await ChatMessage.create({
      userId,
      matchId,
      text: text.trim(),
    });

    await chatMessage.populate('userId', 'name');

    const message = {
      id: chatMessage._id,
      user: {
        id: chatMessage.userId._id,
        name: chatMessage.userId.name,
      },
      text: chatMessage.text,
      createdAt: chatMessage.createdAt,
    };

    // Broadcast message to everyone watching this match
    broadcastToMatch(matchId, {
      type: 'new_chat_message',
      message,
    });

    return res.status(201).json({
      message: 'Message sent successfully',
      chatMessage: message,
    });
  } catch (error) {
    console.error('Chat error:', error.message);
    return res.status(500).json({
      message: 'Failed to send message',
    });
  }
});

export default router;