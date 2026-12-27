import express from 'express';
import mongoose from 'mongoose';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';

const router = express.Router();

// GET all matches
router.get('/', async (req, res) => {
  try {
    const matches = await Match.find();

    res.status(200).json(matches);
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch matches',
      error: error.message,
    });
  }
});

// GET the latest details of a particular match
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid match ID',
      });
    }

    const match = await Match.findById(id);

    if (!match) {
      return res.status(404).json({
        message: 'Match not found',
      });
    }

    res.status(200).json(match);
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch match',
      error: error.message,
    });
  }
});


// GET balls for a particular match
router.get('/:id/balls', async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: 'Invalid match ID',
      });
    }
    const matchExists = await Match.exists({ _id: id });

    if (!matchExists) {
      return res.status(404).json({
        message: 'Match not found',
      });
    }
    const since = Number(req.query.since) || 0;

    const balls = await Ball.find({
      matchId: id,
      seq: { $gt: since },
    }).sort({ seq: 1 });

    res.status(200).json(balls);
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch balls',
      error: error.message,
    });
  }
});

export default router;