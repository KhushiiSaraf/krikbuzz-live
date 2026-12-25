import express from 'express';
import mongoose from 'mongoose';

import { Prediction } from '../models/Prediction.js';
import { Match } from '../models/Match.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

const validBuckets = ['0-5', '6-10', '11+'];

// Submit prediction
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { matchId, innings, over, bucket } = req.body;

    // Validate required fields
    if (!matchId || innings == null || over == null || !bucket) {
      return res.status(400).json({
        message: 'Match ID, innings, over and bucket are required',
      });
    }

    // Validate match ID
    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({
        message: 'Invalid match ID',
      });
    }

    // Validate innings and over
    if (
      !Number.isInteger(innings) ||
      innings < 1 ||
      innings > 2 ||
      !Number.isInteger(over) ||
      over < 0
    ) {
      return res.status(400).json({
        message: 'Invalid innings or over',
      });
    }

    // Validate prediction bucket
    if (!validBuckets.includes(bucket)) {
      return res.status(400).json({
        message: 'Invalid prediction bucket',
      });
    }

    // Check whether match exists and is live
    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({
        message: 'Match not found',
      });
    }

    if (match.status !== 'live') {
      return res.status(400).json({
        message: 'Predictions are only allowed for live matches',
      });
    }

    // Ensure prediction is for the current innings
    if (innings !== match.currentInnings) {
      return res.status(400).json({
        message: 'Predictions are only allowed for the current innings',
      });
    }

    // Determine the next available over
    const nextOver = match.currentOver + (match.currentBall > 0 ? 1 : 0);

    if (over !== nextOver) {
      return res.status(400).json({
        message: 'You can only predict the upcoming over',
      });
    }

    // Save prediction
    const prediction = await Prediction.create({
      userId: req.user.userId,
      matchId,
      innings,
      over,
      bucket,
    });

    return res.status(201).json({
      message: 'Prediction submitted successfully',
      prediction,
    });

  } catch (error) {
    // MongoDB duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'You have already predicted for this over',
      });
    }

    console.error('Prediction error:', error.message);

    return res.status(500).json({
      message: 'Failed to submit prediction',
    });
  }
});

export default router;