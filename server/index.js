import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { eloToDifficulty, generateRoomCode, generateServerDeck } from './mathEngine.js';
import {
  getLeaderboardEntries,
  getStoreMode,
  initStore,
  saveMatchRecord,
  upsertDailyScore,
  upsertUser,
} from './store.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');
const INDEX_HTML = path.join(DIST_DIR, 'index.html');

const PORT = Number(process.env.PORT) || 4000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',') }));
app.use(express.json());

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'oopsmath-server',
    storeMode: getStoreMode(),
    activeRooms: rooms.size,
    queueLength: matchmakingQueue.length,
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/users/sync', async (req, res) => {
  try {
    const user = await upsertUser(req.body || {});
    if (!user) return res.status(400).json({ error: 'Invalid user payload' });
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/daily/score', async (req, res) => {
  try {
    const saved = await upsertDailyScore(req.body || {});
    res.json({ ok: true, score: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/matches', async (req, res) => {
  try {
    const { userId, match } = req.body || {};
    if (!userId || !match) return res.status(400).json({ error: 'userId and match required' });
    const saved = await saveMatchRecord(userId, match);
    res.json({ ok: true, match: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  try {
    const dateKey = String(req.query.dateKey || new Date().toISOString().slice(0, 10));
    const entries = await getLeaderboardEntries(dateKey);
    res.json({ ok: true, entries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Realtime 1v1 Socket.io Arena
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',') },
});

const rooms = new Map();
const matchmakingQueue = [];

function startRoomMatch(room) {
  const avgElo = Math.round(
    room.players.reduce((sum, p) => sum + (p.elo || 1200), 0) / Math.max(1, room.players.length)
  );
  const diff = eloToDifficulty(avgElo);
  room.problems = generateServerDeck(room.category, diff, 80);
  room.status = 'playing';
  room.startTime = Date.now() + 2500;

  io.to(room.code).emit('room:start', {
    code: room.code,
    format: room.format,
    category: room.category,
    players: room.players,
    problems: room.problems,
    startTime: room.startTime,
  });
}

io.on('connection', (socket) => {
  socket.on('room:create', (payload = {}, cb) => {
    const code = generateRoomCode();
    const room = {
      code,
      format: payload.format || 'blitz_60',
      category: payload.category || 'mixed',
      status: 'waiting',
      players: [
        {
          id: socket.id,
          name: String(payload.name || 'Host').slice(0, 20),
          avatar: String(payload.avatar || 'NR').slice(0, 3),
          elo: Number(payload.elo) || 1200,
          score: 0,
        },
      ],
      problems: [],
    };
    rooms.set(code, room);
    socket.join(code);
    if (typeof cb === 'function') cb({ ok: true, code, room });
  });

  socket.on('room:join', (payload = {}, cb) => {
    const code = String(payload.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Room not found or expired' });
      return;
    }
    if (room.players.length >= 2) {
      if (typeof cb === 'function') cb({ ok: false, error: 'Room is already full' });
      return;
    }
    room.players.push({
      id: socket.id,
      name: String(payload.name || 'Challenger').slice(0, 20),
      avatar: String(payload.avatar || 'CH').slice(0, 3),
      elo: Number(payload.elo) || 1200,
      score: 0,
    });
    socket.join(code);
    if (typeof cb === 'function') cb({ ok: true, code, room });
    startRoomMatch(room);
  });

  socket.on('queue:join', (payload = {}, cb) => {
    const entry = {
      id: socket.id,
      name: String(payload.name || 'Speedster').slice(0, 20),
      avatar: String(payload.avatar || 'NR').slice(0, 3),
      elo: Number(payload.elo) || 1200,
      format: payload.format || 'blitz_60',
      category: payload.category || 'mixed',
    };

    // Find closest format+category match
    const matchIdx = matchmakingQueue.findIndex(
      (q) => q.id !== socket.id && q.format === entry.format && q.category === entry.category
    );

    if (matchIdx !== -1) {
      const opp = matchmakingQueue.splice(matchIdx, 1)[0];
      const oppSock = io.sockets.sockets.get(opp.id);
      if (oppSock) {
        const code = generateRoomCode();
        const room = {
          code,
          format: entry.format,
          category: entry.category,
          status: 'waiting',
          players: [
            { id: opp.id, name: opp.name, avatar: opp.avatar, elo: opp.elo, score: 0 },
            { id: entry.id, name: entry.name, avatar: entry.avatar, elo: entry.elo, score: 0 },
          ],
          problems: [],
        };
        rooms.set(code, room);
        oppSock.join(code);
        socket.join(code);
        if (typeof cb === 'function') cb({ ok: true, matched: true, code });
        startRoomMatch(room);
        return;
      }
    }

    // Queue player
    if (!matchmakingQueue.some((q) => q.id === socket.id)) {
      matchmakingQueue.push(entry);
    }
    if (typeof cb === 'function') cb({ ok: true, matched: false });
  });

  socket.on('queue:leave', () => {
    const idx = matchmakingQueue.findIndex((q) => q.id === socket.id);
    if (idx !== -1) matchmakingQueue.splice(idx, 1);
  });

  socket.on('duel:score', ({ roomCode, score }) => {
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (player) player.score = Number(score) || 0;
    io.to(roomCode).emit('duel:score', { playerId: socket.id, score: Number(score) || 0 });
  });

  socket.on('duel:finish', ({ roomCode, score }) => {
    const room = rooms.get(roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    if (player) player.score = Number(score) || 0;
    io.to(roomCode).emit('duel:finished', { roomCode, players: room.players });
  });

  socket.on('disconnect', () => {
    const qIdx = matchmakingQueue.findIndex((q) => q.id === socket.id);
    if (qIdx !== -1) matchmakingQueue.splice(qIdx, 1);
    for (const [code, room] of rooms.entries()) {
      const idx = room.players.findIndex((p) => p.id === socket.id);
      if (idx !== -1) {
        socket.to(code).emit('duel:opponent_left', { playerId: socket.id });
        room.players.splice(idx, 1);
        if (room.players.length === 0) rooms.delete(code);
      }
    }
  });
});

// Serve built production PWA frontend from the same origin when dist/ exists
if (fs.existsSync(INDEX_HTML)) {
  app.use(
    express.static(DIST_DIR, {
      setHeaders: (res, filePath) => {
        const base = path.basename(filePath);
        if (base === 'sw.js' || base === 'manifest.json' || base === 'index.html') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(INDEX_HTML);
  });
}

initStore(process.env.MONGODB_URI).then(() => {
  // Bind dual-stack (IPv4 + IPv6) so http://localhost:4000, http://127.0.0.1:4000, and LAN IPs all work
  server.listen(PORT, () => {
    console.log(
      `[oopsmath-server] Listening on http://localhost:${PORT} (frontend static: ${
        fs.existsSync(INDEX_HTML) ? 'enabled' : 'disabled'
      })`
    );
  });
});
