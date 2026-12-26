import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import matchesRouter from './routes/matches.js';
import authRouter from './routes/auth.js';
import predictionsRouter from './routes/predictions.js';
import leaderboardRouter from './routes/leaderboard.js';
import chatRouter from './routes/chat.js';
import askRouter from './routes/ask.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json());
  app.use('/api', healthRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/predictions', predictionsRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/ask', askRouter);
  
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  return app;
}
