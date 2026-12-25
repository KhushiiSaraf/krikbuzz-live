import express from 'express';
import mongoose from 'mongoose';
import { Prediction } from '../models/Prediction.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const { matchId } = req.query;

    if (!matchId) {
      return res.status(400).json({ message: 'Match ID is required' });
    }

    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({ message: 'Invalid match ID' });
    }

    const leaderboard = await Prediction.aggregate([
      {
        $match: {
          matchId: new mongoose.Types.ObjectId(matchId),
        },
      },
      {
        $group: {
          _id: '$userId',
          totalPoints: { $sum: '$points' },
          totalPredictions: { $sum: 1 },
        },
      },
      {
        $sort: {
          totalPoints: -1,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $project: {
          _id: 0,
          userId: '$_id',
          name: '$user.name',
          totalPoints: 1,
          totalPredictions: 1,
        },
      },
    ]);

    return res.status(200).json({ leaderboard });
  } catch (error) {
    console.error('Leaderboard error:', error.message);
    return res.status(500).json({ message: 'Failed to fetch leaderboard' });
  }
});

export default router;