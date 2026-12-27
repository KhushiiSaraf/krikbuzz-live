import { createApp } from './app.js';
import { config } from './config.js';
import { connectDB } from './config/database.js';
import { Match } from './models/Match.js';
import {
  recoverPendingBalls,
  startSimulator,
} from './services/ballSimulator.js';
import { createServer } from 'http';
import { setupWebSocket } from './websocket.js';
import mongoose from 'mongoose';

async function startServer() {
  await connectDB();

  await recoverPendingBalls();

  const liveMatch = await Match.findOne({ status: 'live' });

  if (liveMatch) {
    startSimulator(liveMatch._id);
  } else {
    console.log('No live match found. Simulator not started.');
  }

  const app = createApp();

  const server = createServer(app);

  setupWebSocket(server);

  server.listen(config.port, () => {
    console.log(`Krikbuzz API listening on http://localhost:${config.port}`);
    console.log(`WebSocket available at ws://localhost:${config.port}/ws`);
  });
}

startServer().catch(async (error) => {
  console.error('Server startup failed:', error.message);

  try {
    await mongoose.disconnect();
  } catch (disconnectError) {
    console.error('MongoDB disconnect failed:', disconnectError.message);
  }

  process.exitCode = 1;
});