import { createApp } from './app.js';
import { config } from './config.js';
import { connectDB } from './config/database.js';
import { Match } from './models/Match.js';
import { startSimulator } from './services/ballSimulator.js';
import { createServer } from 'http';
import { setupWebSocket } from './websocket.js';

async function startServer() {
  await connectDB();
  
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

startServer();