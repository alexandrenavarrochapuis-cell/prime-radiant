import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8787);

// Authoritative in-memory Sector Mesh state (persistent DB adapter pluggable via PostgreSQL/Redis)
const connectedPlayers = new Map();
const historyFeed = [];

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'prime-radiant-sector-mesh',
        commandersOnline: connectedPlayers.size,
      })
    );
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('PRIME RADIANT Sector Mesh WebSocket Server active.');
});

const wss = new WebSocketServer({ server });

function broadcastRoster() {
  const peers = Array.from(connectedPlayers.values()).map((entry) => ({
    ...entry.meta,
    status: 'online',
    lastSeen: entry.lastSeen,
  }));
  const payload = JSON.stringify({ type: 'roster', peers });
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

function broadcastEvent(msgObj) {
  const payload = JSON.stringify(msgObj);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(payload);
  }
}

wss.on('connection', (ws) => {
  let playerId = null;

  // Send recent galactic feed upon connect
  for (const item of historyFeed.slice(-12)) {
    ws.send(JSON.stringify({ type: 'chat', payload: item }));
  }

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'join' || msg.type === 'heartbeat') {
        const meta = msg.payload;
        if (!meta?.id) return;
        playerId = meta.id;
        connectedPlayers.set(playerId, { meta, lastSeen: Date.now(), ws });
        broadcastRoster();
      } else if (msg.type === 'chat' && msg.payload) {
        historyFeed.push(msg.payload);
        if (historyFeed.length > 50) historyFeed.shift();
        broadcastEvent({ type: 'chat', payload: msg.payload });
      }
    } catch {
      // Ignore invalid frames
    }
  });

  ws.on('close', () => {
    if (playerId) {
      connectedPlayers.delete(playerId);
      broadcastRoster();
    }
  });
});

server.listen(PORT, () => {
  console.log(`[PRIME RADIANT] Sector Mesh server listening on ws://localhost:${PORT}`);
});
