import express from 'express';
import mongoose from 'mongoose';
import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { ai, GEMINI_MODEL } from '../services/gemini.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.post('/', authenticateToken, async (req, res) => {
  try {
    const { matchId, question } = req.body;

    // Validate input
    if (!matchId || !question?.trim()) {
      return res.status(400).json({
        message: 'Match ID and question are required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(matchId)) {
      return res.status(400).json({
        message: 'Invalid match ID',
      });
    }

    if (question.trim().length > 500) {
      return res.status(400).json({
        message: 'Question cannot exceed 500 characters',
      });
    }

    // Fetch match information
    const match = await Match.findById(matchId);

    if (!match) {
      return res.status(404).json({
        message: 'Match not found',
      });
    }

    // Fetch the latest 12 deliveries
    const recentBalls = await Ball.find({ matchId })
      .sort({ seq: -1 })
      .limit(12)
      .lean();

    recentBalls.reverse();

    // Prepare match context for Gemini
    const matchContext = {
      teams: `${match.teamA} vs ${match.teamB}`,
      status: match.status,
      innings: match.currentInnings,
      score: `${match.score}/${match.wickets}`,
      overs: `${match.currentOver}.${match.currentBall}`,
      recentDeliveries: recentBalls.map((ball) => ({
        over: ball.over + 1,
        ball: ball.ball,
        runs: ball.runs,
        extras: ball.extras,
        wicket: ball.isWicket,
        commentary: ball.commentary,
      })),
    };

    // Ask Gemini using actual match data
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `
        You are Krikbuzz Live's cricket match assistant.

        Answer the user's question using ONLY the match data provided below.

        Rules:
        - Never invent scores, player names, statistics or events.
        - If the available data does not contain the answer, clearly say so.
        - Do not assume information that is not provided.
        - Keep the answer concise and conversational (1-3 sentences).
        - For delivery summaries, use compact bullet points.
        - Use standard cricket over notation (e.g. 10.5).
        - Avoid unnecessary introductions and lengthy explanations.

        Match data:
        ${JSON.stringify(matchContext)}

        User question:
        ${question.trim()}
      `,
      config: {
        temperature: 0.2,
        maxOutputTokens: 200,
      },
    });

    const answer = response.text?.trim();

    if (!answer) {
      throw new Error('Gemini returned an empty answer');
    }

    return res.status(200).json({ answer });

  } catch (error) {
    console.error('Ask Match error:', error.message);

    return res.status(500).json({
      message: 'Failed to answer your question',
    });
  }
});

export default router;