import { ai, GEMINI_MODEL } from './gemini.js';
import { Ball } from '../models/Ball.js';
import { broadcastToMatch } from '../websocket.js';

export async function generateCommentary(ball, scoreboard) {
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `
        You are an enthusiastic cricket commentator.

        Generate one short, engaging commentary sentence
        for the following delivery.

        Delivery information:
        - Innings: ${ball.innings}
        - Over number: ${ball.over + 1}
        - Ball number: ${ball.ball}
        - Runs scored: ${ball.runs}
        - Wicket: ${ball.isWicket ? 'Yes' : 'No'}

        Rules:
        - Describe only what happened on this delivery.
        - Never invent player names, scores or statistics.
        - Do not mention the total match score.
        - Do not invent events that aren't in the delivery data.
        - If a wicket occurred, emphasize the dismissal.
        - Keep the commentary to one exciting sentence.

        Return only the commentary sentence.
      `,
      config: {
        temperature: 0.7,
        maxOutputTokens: 60,
      },
    });

    const commentary = response.text.trim();

    if (!commentary) {
      throw new Error('Empty commentary response');
    }

    // Save generated commentary in MongoDB
    await Ball.findByIdAndUpdate(ball._id, {
      commentary,
    });

    // Notify connected users that commentary is ready
    broadcastToMatch(ball.matchId, {
      type: 'commentary_update',
      ballId: ball._id,
      seq: ball.seq,
      commentary,
    });

    console.log('AI commentary generated:', commentary);

  } catch (error) {
    console.error('AI commentary failed:', error.message);
  }
}