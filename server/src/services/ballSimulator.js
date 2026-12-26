import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { broadcastToMatch } from '../websocket.js';
import { scorePredictions } from './predictionScoring.js';
import { generateCommentary } from './commentary.js';

const deliveries = [
  { runs: 1, isWicket: false },
  { runs: 4, isWicket: false },
  { runs: 0, isWicket: false },
  { runs: 6, isWicket: false },
  { runs: 2, isWicket: false },
  { runs: 0, isWicket: true },
];

let deliveryIndex = 0;

export async function generateBall(matchId) {
  const match = await Match.findById(matchId);

  if (!match) {
    throw new Error('Match not found');
  }

  if (match.status !== 'live') {
    throw new Error('Match is not live');
  }

  const delivery = deliveries[deliveryIndex];

  const ballNumber = match.currentBall + 1;
  const overNumber = match.currentOver;

  const ball = await Ball.create({
    matchId: match._id,
    innings: match.currentInnings,
    over: overNumber,
    ball: ballNumber,
    runs: delivery.runs,
    isWicket: delivery.isWicket,
    seq: match.nextSeq,
  });

  match.score += delivery.runs;
  if (delivery.isWicket) {
    match.wickets += 1;
  }

  match.nextSeq += 1;

  if (ballNumber === 6) {
    match.currentOver += 1;
    match.currentBall = 0;
  } else {
    match.currentBall = ballNumber;
  }

  if (match.currentOver >= match.totalOvers || match.wickets >= 10) {
    match.status = 'completed';
    }

  await match.save();

  broadcastToMatch(match._id, {
    type: 'new_ball',
    ball,
    scoreboard: {
        score: match.score,
        wickets: match.wickets,
        currentOver: match.currentOver,
        currentBall: match.currentBall,
    },
   });

   // Generate AI commentary in the background
    generateCommentary(ball, {
      score: match.score,
      wickets: match.wickets,
    });

   if (ballNumber === 6) {
      try {
        await scorePredictions(match._id, match.currentInnings, overNumber);
      } catch (error) {
        console.error('Prediction scoring failed:', error.message);
      }
    }

    deliveryIndex = (deliveryIndex + 1) % deliveries.length;

    return ball;
}

export function startSimulator(matchId) {
  console.log('Starting ball simulator...');

  const timer = setInterval(async () => {
    try {
      const ball = await generateBall(matchId);
      console.log('New ball generated:', ball);

      const match = await Match.findById(matchId);

      if (match.status === 'completed') {
        clearInterval(timer);
        console.log('Match completed. Simulator stopped.');
      }

    } catch (error) {
      console.error('Simulator error:', error.message);
      clearInterval(timer);
    }
  }, 5000);
}