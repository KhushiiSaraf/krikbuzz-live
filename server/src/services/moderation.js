import { ai, GEMINI_MODEL } from './gemini.js';

export async function moderateMessage(message) {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `
      You are a chat moderator for a live cricket application.

      Decide whether this message should be allowed.

      BLOCK messages containing:
      - Hate speech or targeted slurs.
      - Threats or harassment.
      - Abusive or sexually explicit content.

      ALLOW messages containing:
      - Normal cricket discussions.
      - Friendly teasing and banter.
      - Criticism of players or teams.
      - Excitement and celebrations.

      Message: "${message}"

      Return exactly one word: ALLOW or BLOCK.
    `,
    config: {
      temperature: 0,
      maxOutputTokens: 5,
    },
  });

  const result = response.text.trim().toUpperCase();

  if (result !== 'ALLOW' && result !== 'BLOCK') {
    throw new Error('Invalid moderation response from Gemini');
  }

  return result === 'ALLOW';
}