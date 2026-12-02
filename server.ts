import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI } from '@google/genai';
import type {
  MatchFormat,
  MatchLength,
  MultiplayerRoomState,
  RoomSeat,
  SeatIndex,
  TeamId,
} from './src/types/carrom.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface InternalRoom {
  state: MultiplayerRoomState;
  sockets: Map<string, WebSocket>;
  activeGameSnapshot: unknown | null;
  lastActivityAt: number;
}

const rooms = new Map<string, InternalRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `CR${Date.now().toString().slice(-4)}`;
}

function buildSeatsForFormat(format: MatchFormat): RoomSeat[] {
  const seatIndices: SeatIndex[] = format === '1v1' ? [0, 2] : [0, 1, 2, 3];
  return seatIndices.map((seat) => ({
    seat,
    team: (seat % 2) as TeamId,
    clientId: null,
    name: `Open Seat ${seat + 1}`,
    strikerSkinId: 'striker_ivory',
    ready: false,
    isAI: false,
  }));
}

function broadcastRoom(room: InternalRoom, payload: Record<string, unknown>, excludeClientId?: string): void {
  const serialized = JSON.stringify(payload);
  for (const [cid, ws] of room.sockets.entries()) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
    }
  }
}

function sendToClient(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

// Cleanup stale rooms older than 2 hours
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.lastActivityAt < cutoff && room.sockets.size === 0) {
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicList = Array.from(rooms.values())
      .filter((r) => r.state.status === 'waiting')
      .slice(0, 12)
      .map((r) => ({
        code: r.state.code,
        format: r.state.format,
        matchLength: r.state.matchLength,
        playerCount: r.state.seats.filter((s) => s.clientId !== null).length,
        maxPlayers: r.state.seats.length,
        hostName: r.state.seats.find((s) => s.clientId === r.state.hostClientId)?.name ?? 'Host',
      }));
    res.json({ rooms: publicList });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found. Check the room code and try again.' });
      return;
    }
    res.json({ room: room.state });
  });

  // Genie 4 Interactive World ephemeral auth token endpoint
  app.post('/api/genie/session', async (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(400).json({
        error: 'A paid Gemini API key is required for Genie 4 live interactive worlds.',
      });
      return;
    }
    try {
      const serverAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });
      const interaction = await serverAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await serverAi.interactions.authTokens.create(interaction.id, {
        api_version: 'v1beta',
      });
      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize Genie 4 session.';
      res.status(502).json({ error: msg });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundClientId: string | null = null;
    let boundRoomCode: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        sendToClient(ws, { type: 'error', message: 'Invalid JSON payload.' });
        return;
      }

      const type = String(msg.type || '');
      const clientId = typeof msg.clientId === 'string' ? msg.clientId : boundClientId;

      if (type === 'room:create') {
        const cid = String(msg.clientId || `c_${Math.random().toString(36).slice(2, 10)}`);
        const format: MatchFormat = msg.format === '2v2' ? '2v2' : '1v1';
        const matchLength: MatchLength =
          msg.matchLength === '3-boards' || msg.matchLength === '25-points' ? msg.matchLength : '1-board';
        const name = String(msg.name || 'Host').slice(0, 20);
        const strikerSkinId = String(msg.strikerSkinId || 'striker_ivory');
        const boardSkinId = String(msg.boardSkinId || 'board_classic_sheesham');

        const code = generateRoomCode();
        const seats = buildSeatsForFormat(format);
        seats[0] = {
          seat: 0,
          team: 0,
          clientId: cid,
          name,
          strikerSkinId,
          ready: true,
          isAI: false,
        };

        const room: InternalRoom = {
          state: {
            code,
            format,
            matchLength,
            hostClientId: cid,
            status: 'waiting',
            seats,
            boardSkinId,
            createdAt: Date.now(),
          },
          sockets: new Map([[cid, ws]]),
          activeGameSnapshot: null,
          lastActivityAt: Date.now(),
        };
        rooms.set(code, room);
        boundClientId = cid;
        boundRoomCode = code;

        sendToClient(ws, { type: 'room:state', room: room.state, clientId: cid });
        return;
      }

      if (type === 'room:join') {
        const cid = String(msg.clientId || `c_${Math.random().toString(36).slice(2, 10)}`);
        const code = String(msg.code || '').trim().toUpperCase();
        const name = String(msg.name || 'Guest').slice(0, 20);
        const strikerSkinId = String(msg.strikerSkinId || 'striker_amber');

        const room = rooms.get(code);
        if (!room) {
          sendToClient(ws, { type: 'error', message: `Room "${code}" was not found.` });
          return;
        }

        room.lastActivityAt = Date.now();
        boundClientId = cid;
        boundRoomCode = code;
        room.sockets.set(cid, ws);

        // Reconnect existing seat if clientId already seated
        let seat = room.state.seats.find((s) => s.clientId === cid);
        if (!seat) {
          if (room.state.status !== 'waiting') {
            sendToClient(ws, { type: 'error', message: 'This match is already in progress.' });
            return;
          }
          // Prefer opposing team first in 1v1 or open seat
          seat =
            room.state.seats.find((s) => s.clientId === null && s.team === 1) ??
            room.state.seats.find((s) => s.clientId === null);

          if (!seat) {
            sendToClient(ws, { type: 'error', message: 'Room is full.' });
            return;
          }
          seat.clientId = cid;
          seat.name = name;
          seat.strikerSkinId = strikerSkinId;
          seat.ready = false;
          seat.isAI = false;
        } else {
          seat.name = name;
          seat.strikerSkinId = strikerSkinId;
        }

        broadcastRoom(room, { type: 'room:state', room: room.state });
        if (room.activeGameSnapshot) {
          sendToClient(ws, { type: 'game:sync', snapshot: room.activeGameSnapshot });
        }
        return;
      }

      if (!boundRoomCode || !clientId) {
        sendToClient(ws, { type: 'error', message: 'Not connected to a room.' });
        return;
      }
      const room = rooms.get(boundRoomCode);
      if (!room) {
        sendToClient(ws, { type: 'error', message: 'Room no longer exists.' });
        return;
      }
      room.lastActivityAt = Date.now();

      if (type === 'room:ready') {
        const seat = room.state.seats.find((s) => s.clientId === clientId);
        if (seat) {
          seat.ready = Boolean(msg.ready);
          broadcastRoom(room, { type: 'room:state', room: room.state });
        }
        return;
      }

      if (type === 'room:switch_seat') {
        if (room.state.status !== 'waiting') return;
        const targetSeatIdx = Number(msg.seat) as SeatIndex;
        const currentSeat = room.state.seats.find((s) => s.clientId === clientId);
        const targetSeat = room.state.seats.find((s) => s.seat === targetSeatIdx);
        if (currentSeat && targetSeat && targetSeat.clientId === null) {
          targetSeat.clientId = currentSeat.clientId;
          targetSeat.name = currentSeat.name;
          targetSeat.strikerSkinId = currentSeat.strikerSkinId;
          targetSeat.ready = currentSeat.ready;
          targetSeat.isAI = false;

          currentSeat.clientId = null;
          currentSeat.name = `Open Seat ${currentSeat.seat + 1}`;
          currentSeat.ready = false;
          currentSeat.isAI = false;
          broadcastRoom(room, { type: 'room:state', room: room.state });
        }
        return;
      }

      if (type === 'room:start') {
        if (room.state.hostClientId !== clientId) {
          sendToClient(ws, { type: 'error', message: 'Only the host can start the match.' });
          return;
        }
        const fillWithAI = Boolean(msg.fillWithAI);
        if (fillWithAI) {
          for (const s of room.state.seats) {
            if (s.clientId === null) {
              s.isAI = true;
              s.name = `Bot ${s.seat + 1}`;
              s.ready = true;
            }
          }
        }
        const team0HasPlayer = room.state.seats.some((s) => s.team === 0 && (s.clientId !== null || s.isAI));
        const team1HasPlayer = room.state.seats.some((s) => s.team === 1 && (s.clientId !== null || s.isAI));
        if (!team0HasPlayer || !team1HasPlayer) {
          sendToClient(ws, { type: 'error', message: 'Need at least one player or bot on both teams.' });
          return;
        }
        room.state.status = 'playing';
        room.activeGameSnapshot = null;
        broadcastRoom(room, { type: 'room:started', room: room.state });
        return;
      }

      if (type === 'game:place_striker') {
        const offset = Number(msg.offset);
        if (!Number.isFinite(offset)) return;
        broadcastRoom(room, { type: 'game:place_striker', clientId, offset }, clientId);
        return;
      }

      if (type === 'game:shoot') {
        const offset = Number(msg.offset);
        const angle = Number(msg.angle);
        const power = Number(msg.power);
        if (!Number.isFinite(offset) || !Number.isFinite(angle) || !Number.isFinite(power)) return;
        broadcastRoom(room, { type: 'game:shoot', clientId, offset, angle, power });
        return;
      }

      if (type === 'game:sync') {
        room.activeGameSnapshot = msg.snapshot ?? null;
        broadcastRoom(room, { type: 'game:sync', snapshot: room.activeGameSnapshot }, clientId);
        return;
      }

      if (type === 'room:rematch') {
        room.state.status = 'waiting';
        room.activeGameSnapshot = null;
        for (const s of room.state.seats) {
          if (s.isAI) {
            s.isAI = false;
            s.name = `Open Seat ${s.seat + 1}`;
            s.ready = false;
          } else if (s.clientId !== room.state.hostClientId) {
            s.ready = false;
          }
        }
        broadcastRoom(room, { type: 'room:state', room: room.state });
        return;
      }

      if (type === 'room:leave') {
        handleDisconnect(room, clientId);
        boundRoomCode = null;
        return;
      }
    });

    ws.on('close', () => {
      if (boundRoomCode && boundClientId) {
        const room = rooms.get(boundRoomCode);
        if (room) {
          room.sockets.delete(boundClientId);
          // Only remove seat immediately if waiting; keep seat in playing state for reconnect
          if (room.state.status === 'waiting') {
            handleDisconnect(room, boundClientId);
          } else {
            broadcastRoom(room, { type: 'room:peer_disconnected', clientId: boundClientId });
          }
        }
      }
    });
  });

  function handleDisconnect(room: InternalRoom, clientId: string): void {
    room.sockets.delete(clientId);
    const seat = room.state.seats.find((s) => s.clientId === clientId);
    if (seat) {
      seat.clientId = null;
      seat.name = `Open Seat ${seat.seat + 1}`;
      seat.ready = false;
      seat.isAI = false;
    }
    if (room.state.hostClientId === clientId) {
      const nextHost = room.state.seats.find((s) => s.clientId !== null && !s.isAI);
      if (nextHost && nextHost.clientId) {
        room.state.hostClientId = nextHost.clientId;
      }
    }
    const anyHumans = room.state.seats.some((s) => s.clientId !== null && !s.isAI);
    if (!anyHumans) {
      rooms.delete(room.state.code);
    } else {
      broadcastRoom(room, { type: 'room:state', room: room.state });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Carrom Royale 3D server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
