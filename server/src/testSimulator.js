import './config.js';
import mongoose from 'mongoose';
import { connectDB } from './config/database.js';
import { Match } from './models/Match.js';
import { generateBall } from './services/ballSimulator.js';

async function testSimulator() {
  try {
    await connectDB();

    const match = await Match.findOne({ status: 'live' });

    if (!match) {
      throw new Error('No live match found');
    }

    const ball = await generateBall(match._id);

    console.log('Generated ball:', ball);
    console.log('Updated scoreboard:', {
      score: (await Match.findById(match._id)).score,
      wickets: (await Match.findById(match._id)).wickets,
    });

  } catch (error) {
    console.error('Test failed:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

testSimulator();