import './config.js';
import { connectDB } from './config/database.js';
import { Match } from './models/Match.js';

async function seedDatabase() {
  try {
    await connectDB();

    const match = await Match.create({
      teamA: 'India',
      teamB: 'Australia',
      status: 'live',
      currentInnings: 1,
      totalOvers: 20,
    });

    console.log('Demo match created:', match);

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exit(1);
  }
}

seedDatabase();