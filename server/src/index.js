import { createApp } from './app.js';
import { config } from './config.js';
import { connectDB } from './config/database.js';

async function startServer() {
  await connectDB();

  const app = createApp();

  app.listen(config.port, () => {
    console.log(`Krikbuzz API listening on http://localhost:${config.port}`);
  });
}

startServer();