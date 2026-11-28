import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8787);
const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'universe-state.json');

// Persistent shared galaxy state across restarts
let universe = {
  commanders: {}, // id -> { id, civName, ethos, systemsCount, year, fleetCruisers, lastSeen }
  starClaims: {}, // systemId -> { ownerId, ownerName, claimedAt }
  historyFeed: [], // recent galactic chat, treaties, and wars
};

function loadUniverse() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        universe = {
          commanders: parsed.commanders || {},
          starClaims: parsed.starClaims || {},
          historyFeed: Array.isArray(parsed.historyFeed) ? parsed.historyFeed : [],
        };
      }
    }
  } catch (err) {
    console.warn('[PRIME RADIANT] Starting fresh universe state:', err.message);
  }
}

let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(STATE_FILE, JSON.stringify(universe, null, 2));
    } catch (err) {
      console.error('[PRIME RADIANT] Failed saving universe state:', err.message);
    }
  }, 1500);
}

loadUniverse();

const onlineSockets = new Map(); // playerId -> ws

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'prime-radiant-sector-mesh',
        onlineCommanders: onlineSockets.size,
        totalRegisteredCivilizations: Object.keys(universe.commanders).length,
        claimedStars: Object.keys(universe.starClaims).length,
      })
    );
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(
    JSON.stringify({
      name: 'PRIME RADIANT Sector Mesh Server',
      status: 'online',
      online: onlineSockets.size,
      websocketProtocol: 'wss',
    })
  );
});

const wss = new WebSocketServer({ server });

function broadcastAll(obj) {
  const payload = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(payload);
    }
  }
}

function broadcastRoster() {
  const now = Date.now();
  const peers = Object.values(universe.commanders)
    .map((cmd) => ({
      ...cmd,
      status: onlineSockets.has(cmd.id) ? 'online' : 'regent_idle',
    }))
    .sort((a, b) => (a.status === 'online' ? -1 : 1) || b.lastSeen - a.lastSeen)
    .slice(0, 60);

  broadcastAll({
    type: 'roster',
    peers,
    starClaims: universe.starClaims,
    serverTime: now,
  });
}

function appendFeed(item) {
  universe.historyFeed.push(item);
  if (universe.historyFeed.length > 80) {
    universe.historyFeed = universe.historyFeed.slice(-80);
  }
  scheduleSave();
  broadcastAll({ type: 'chat', payload: item });
}

wss.on('connection', (ws) => {
  let playerId = null;

  for (const item of universe.historyFeed.slice(-15)) {
    ws.send(JSON.stringify({ type: 'chat', payload: item }));
  }

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'join' || msg.type === 'heartbeat') {
        const meta = msg.payload;
        if (!meta?.id) return;
        playerId = String(meta.id);
        onlineSockets.set(playerId, ws);
        universe.commanders[playerId] = {
          id: playerId,
          civName: String(meta.civName || 'Unknown Directorate').slice(0, 36),
          ethos: meta.ethos || 'encyclopedist',
          systemsCount: Number(meta.systemsCount || 2),
          year: Number(meta.year || 2035),
          lastSeen: Date.now(),
        };
        scheduleSave();
        broadcastRoster();
      } else if (msg.type === 'chat' && msg.payload) {
        const item = {
          id: msg.payload.id || `m-${Date.now()}`,
          sender: String(msg.payload.sender || 'Commander').slice(0, 36),
          text: String(msg.payload.text || '').slice(0, 280),
          kind: msg.payload.kind || 'chat',
          timestamp: Date.now(),
        };
        if (item.text) appendFeed(item);
      } else if (msg.type === 'claim_star' && msg.payload?.systemId && playerId) {
        const systemId = String(msg.payload.systemId);
        if (systemId !== 'sol') {
          universe.starClaims[systemId] = {
            ownerId: playerId,
            ownerName: universe.commanders[playerId]?.civName || 'Commander',
            claimedAt: Date.now(),
          };
          scheduleSave();
          broadcastRoster();
        }
      }
    } catch {
      // Ignore malformed frames
    }
  });

  ws.on('close', () => {
    if (playerId) {
      onlineSockets.delete(playerId);
      if (universe.commanders[playerId]) {
        universe.commanders[playerId].lastSeen = Date.now();
        scheduleSave();
      }
      broadcastRoster();
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[PRIME RADIANT] Persistent Sector Mesh listening on port ${PORT}`);
});
