import { WebSocketServer, WebSocket } from 'ws';
import { Ball } from './models/Ball.js';
import { Match } from './models/Match.js';

const matchConnections = new Map();

export function setupWebSocket(server) {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
  });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, 'http://localhost');

    const matchId = url.searchParams.get('matchId');
    const since = Number(url.searchParams.get('since')) || 0;

    if (!matchConnections.has(matchId)) {
    matchConnections.set(matchId, new Set());
    }

    ws.isReplaying = true;
    ws.pendingMessages = [];

    matchConnections.get(matchId).add(ws);

    console.log('New WebSocket connection:', matchId);

    ws.send(JSON.stringify({
      type: 'connected',
      matchId,
    }));

    try {
    // Fetch all balls generated after the client's last received sequence
    const missedBalls = await Ball.find({
        matchId,
        seq: { $gt: since },
    }).sort({ seq: 1 });

    const match = await Match.findById(matchId);

    // Convert recovered balls into WebSocket messages
    const replayMessages = missedBalls.map((ball) => ({
        type: 'new_ball',
        ball,
        scoreboard: {
            score: match.score,
            wickets: match.wickets,
            currentOver: match.currentOver,
            currentBall: match.currentBall,
        },
    }));

    // Combine recovered balls with live messages received during recovery
    const allMessages = [...replayMessages, ...ws.pendingMessages];

    // Remove duplicates using sequence numbers
    const uniqueMessages = new Map();

    for (const message of allMessages) {
        uniqueMessages.set(message.ball.seq, message);
    }

    // Send messages in sequence order
    const sortedMessages = [...uniqueMessages.values()].sort(
        (a, b) => a.ball.seq - b.ball.seq
    );

    for (const message of sortedMessages) {
        if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
        }
    }

    // Recovery finished; future messages can be sent directly
    ws.isReplaying = false;
    ws.pendingMessages = [];

    console.log(`Recovered ${missedBalls.length} balls for match ${matchId}`);

    } catch (error) {
    console.error('Ball recovery failed:', error.message);
    ws.isReplaying = false;
    }

    ws.on('close', () => {
    const connections = matchConnections.get(matchId);

    connections.delete(ws);

    if (connections.size === 0) {
        matchConnections.delete(matchId);
    }

    console.log('User disconnected:', matchId);
    });

  });

  return wss;
}

export function broadcastToMatch(matchId, message) {
  const connections = matchConnections.get(String(matchId));

  if (!connections) return;

  const data = JSON.stringify(message);

  for (const ws of connections) {
    if (ws.readyState === WebSocket.OPEN) {
        if (ws.isReplaying) {
        ws.pendingMessages.push(message);
        continue;
        }

        ws.send(data);
    }
 }
}