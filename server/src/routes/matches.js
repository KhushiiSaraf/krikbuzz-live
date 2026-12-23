import express from 'express';
import { Match } from '../models/Match.js';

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

export default router;