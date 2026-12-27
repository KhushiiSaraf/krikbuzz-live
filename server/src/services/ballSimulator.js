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

let isGenerating = false;
const MAX_RESERVATION_ATTEMPTS = 5;
const RESERVATION_RETRY_DELAY_MS = 25;

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function getReservation(match, existingBall) {
  const seq = match.nextSeq;
  const delivery = existingBall
    ? { runs: existingBall.runs, isWicket: existingBall.isWicket }
    : deliveries[(seq - 1) % deliveries.length];
  const ballNumber = match.currentBall + 1;
  const overNumber = match.currentOver;

  if (
    existingBall
    && (
      existingBall.innings !== match.currentInnings
      || existingBall.over !== overNumber
      || existingBall.ball !== ballNumber
    )
  ) {
    throw new Error(
      `Existing Ball ${seq} does not match the current scoreboard for match ${match._id}`
    );
  }

  const scoreAfter = match.score + delivery.runs;
  const wicketsAfter = match.wickets + (delivery.isWicket ? 1 : 0);
  const currentOverAfter = ballNumber === 6
    ? match.currentOver + 1
    : match.currentOver;
  const currentBallAfter = ballNumber === 6 ? 0 : ballNumber;
  const statusAfter = currentOverAfter >= match.totalOvers || wicketsAfter >= 10
    ? 'completed'
    : 'live';

  return {
    seq,
    innings: match.currentInnings,
    over: overNumber,
    ball: ballNumber,
    runs: delivery.runs,
    isWicket: delivery.isWicket,
    scoreAfter,
    wicketsAfter,
    currentOverAfter,
    currentBallAfter,
    statusAfter,
  };
}

function ballMatchesReservation(ball, matchId, reservation) {
  return String(ball.matchId) === String(matchId)
    && ball.seq === reservation.seq
    && ball.innings === reservation.innings
    && ball.over === reservation.over
    && ball.ball === reservation.ball
    && ball.runs === reservation.runs
    && ball.isWicket === reservation.isWicket;
}

async function ensureReservedBall(matchId, reservation) {
  const filter = { matchId, seq: reservation.seq };
  const existingBall = await Ball.findOne(filter);

  if (existingBall) {
    if (!ballMatchesReservation(existingBall, matchId, reservation)) {
      throw new Error(
        `Ball conflict for match ${matchId} sequence ${reservation.seq}`
      );
    }
    return existingBall;
  }

  try {
    return await Ball.create({
      matchId,
      innings: reservation.innings,
      over: reservation.over,
      ball: reservation.ball,
      runs: reservation.runs,
      isWicket: reservation.isWicket,
      seq: reservation.seq,
    });
  } catch (insertError) {
    let persistedBall;

    try {
      persistedBall = await Ball.findOne(filter);
    } catch (verificationError) {
      throw new AggregateError(
        [insertError, verificationError],
        `Could not verify Ball insertion for match ${matchId} sequence ${reservation.seq}`
      );
    }

    if (persistedBall) {
      if (!ballMatchesReservation(persistedBall, matchId, reservation)) {
        throw new Error(
          `Ball conflict for match ${matchId} sequence ${reservation.seq}`,
          { cause: insertError }
        );
      }
      return persistedBall;
    }

    if (insertError.code === 11000) {
      throw new Error(
        `Duplicate Ball key for match ${matchId} sequence ${reservation.seq}, but no matching Ball was found`,
        { cause: insertError }
      );
    }

    throw insertError;
  }
}

async function publishFinalizedBall(ball, match) {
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

  generateCommentary(ball, {
    score: match.score,
    wickets: match.wickets,
  });

  if (ball.ball === 6) {
    try {
      await scorePredictions(match._id, ball.innings, ball.over);
    } catch (error) {
      console.error('Prediction scoring failed:', error.message);
    }
  }
}

async function completePendingBall(matchId, pendingBall) {
  const reservation = pendingBall.toObject
    ? pendingBall.toObject()
    : pendingBall;
  const ball = await ensureReservedBall(matchId, reservation);
  const finalizedMatch = await Match.findOneAndUpdate(
    { _id: matchId, 'pendingBall.seq': reservation.seq },
    {
      $set: {
        score: reservation.scoreAfter,
        wickets: reservation.wicketsAfter,
        currentOver: reservation.currentOverAfter,
        currentBall: reservation.currentBallAfter,
        status: reservation.statusAfter,
      },
      $unset: { pendingBall: 1 },
    },
    { new: true, runValidators: true }
  );

  if (!finalizedMatch) {
    const currentMatch = await Match.findById(matchId);

    if (!currentMatch) {
      throw new Error(`Match not found while finalizing ${matchId}`);
    }

    if (
      currentMatch.pendingBall
      && currentMatch.pendingBall.seq === reservation.seq
    ) {
      throw new Error(
        `Could not finalize match ${matchId} sequence ${reservation.seq}`
      );
    }

    if (currentMatch.nextSeq <= reservation.seq) {
      throw new Error(
        `Match ${matchId} has an unresolved reservation at sequence ${reservation.seq}`
      );
    }

    return ball;
  }

  await publishFinalizedBall(ball, finalizedMatch);
  return ball;
}

export async function recoverPendingBalls() {
  const matches = await Match.find({ pendingBall: { $exists: true } })
    .select('_id pendingBall');

  for (const match of matches) {
    await completePendingBall(match._id, match.pendingBall);
  }
}

export async function generateBall(matchId) {
  for (let attempt = 0; attempt < MAX_RESERVATION_ATTEMPTS; attempt += 1) {
    const match = await Match.findById(matchId);

    if (!match) {
      throw new Error('Match not found');
    }

    if (match.pendingBall) {
      return completePendingBall(match._id, match.pendingBall);
    }

    if (match.status !== 'live') {
      throw new Error('Match is not live');
    }

    if (!Number.isSafeInteger(match.nextSeq) || match.nextSeq < 1) {
      throw new Error(`Invalid nextSeq for match ${match._id}`);
    }

    const existingBall = await Ball.findOne({
      matchId: match._id,
      seq: match.nextSeq,
    });
    const reservation = getReservation(match, existingBall);
    const sequenceCondition = match.$isDefault('nextSeq')
      ? {
          $or: [
            { nextSeq: match.nextSeq },
            { nextSeq: { $exists: false } },
          ],
        }
      : { nextSeq: match.nextSeq };

    const claimedMatch = await Match.findOneAndUpdate(
      {
        _id: match._id,
        status: 'live',
        pendingBall: { $exists: false },
        ...sequenceCondition,
      },
      {
        $set: {
          nextSeq: reservation.seq + 1,
          pendingBall: reservation,
        },
      },
      { new: true, runValidators: true }
    );

    if (claimedMatch) {
      return completePendingBall(match._id, reservation);
    }

    await delay(RESERVATION_RETRY_DELAY_MS * (attempt + 1));
  }

  throw new Error(
    `Could not reserve a delivery for match ${matchId} after ${MAX_RESERVATION_ATTEMPTS} attempts`
  );
}


export function startSimulator(matchId) {
  console.log('Starting ball simulator...');

  const timer = setInterval(async () => {
    // Don't start another ball while the previous one is processing.
    if (isGenerating) {
      console.log('Previous ball is still processing. Skipping tick.');
      return;
    }

    isGenerating = true;

    try {
      const ball = await generateBall(matchId);
      console.log('New ball generated:', ball);

      const match = await Match.findById(matchId);

      if (!match || match.status === 'completed') {
        clearInterval(timer);
        console.log('Match completed. Simulator stopped.');
      }
    } catch (error) {
      console.error('Simulator error:', error.message);
      clearInterval(timer);
    } finally {
      isGenerating = false;
    }
  }, 5000);
}
