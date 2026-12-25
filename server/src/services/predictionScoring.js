import { Ball } from '../models/Ball.js';
import { Prediction } from '../models/Prediction.js';

export async function scorePredictions(matchId, innings, over) {
  // Fetch all balls from the completed over
  const balls = await Ball.find({
    matchId,
    innings,
    over,
  });

  // Calculate total runs (including extras)
  const totalRuns = balls.reduce(
    (total, ball) => total + ball.runs + ball.extras,
    0
  );

  // Determine the actual runs bucket
  let actualBucket;

  if (totalRuns <= 5) {
    actualBucket = '0-5';
  } else if (totalRuns <= 10) {
    actualBucket = '6-10';
  } else {
    actualBucket = '11+';
  }

  // Find predictions for this over
  const predictions = await Prediction.find({
    matchId,
    innings,
    over,
  });

  // Award points
  for (const prediction of predictions) {
    prediction.points = prediction.bucket === actualBucket ? 10 : 0;
  }

  // Save updated predictions
  await Promise.all(predictions.map((prediction) => prediction.save()));

  console.log(
    `Over ${over} completed. Actual runs: ${totalRuns}. Correct bucket: ${actualBucket}`
  );
}