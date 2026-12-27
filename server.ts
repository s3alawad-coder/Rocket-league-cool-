import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClientCarStatePayload,
  ClientToServerMsg,
  OnlineBallSnapshot,
  OnlineCarSnapshot,
  OnlineGoalEvent,
  OnlinePlayerProfile,
  OnlineRoomMode,
  OnlineRoomPhase,
  OnlineRoomSnapshot,
  ServerToClientMsg,
} from './src/online/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Field dimensions matching src/data/presets.ts FIELD (96 x 120 octagonal arena)
const FIELD_HALF_W = 48;
const FIELD_HALF_L = 60;
const FIELD_CORNER_CUT = 14;
const FIELD_HEIGHT = 24;
const GOAL_HALF_W = 11;
const GOAL_HEIGHT = 6.8;
const GOAL_DEPTH = 9.5;
const BALL_RADIUS = 1.85;
const INV_SQRT2 = Math.SQRT1_2;
const MATCH_DURATION_SEC = 180;
const MAX_ROOM_PLAYERS = 8;
const TICK_RATE_MS = 33; // ~30 Hz physics tick
const BROADCAST_EVERY_TICKS = 2; // ~15-20 Hz snapshot broadcast

interface ConnectedPlayer {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  profile: OnlinePlayerProfile;
  team: 'blue' | 'orange';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  boosting: boolean;
  lastTouchAt: number;
}

interface RoomState {
  code: string;
  mode: OnlineRoomMode;
  phase: OnlineRoomPhase;
  hostId: string;
  blueScore: number;
  orangeScore: number;
  timeRemaining: number;
  isOvertime: boolean;
  countdown: number;
  countdownAccum: number;
  goalPauseTimer: number;
  ball: OnlineBallSnapshot;
  lastTouchName: string;
  lastTouchTeam: 'blue' | 'orange';
  lastGoal: OnlineGoalEvent | null;
  players: Map<string, ConnectedPlayer>;
  tickCount: number;
}

const rooms = new Map<string, RoomState>();
const players = new Map<string, ConnectedPlayer>();

let nextPlayerSeq = 1;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `RL${Math.floor(1000 + Math.random() * 8999)}`;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(min, Math.min(max, v));
}

function sanitizeProfile(raw?: Partial<OnlinePlayerProfile>): OnlinePlayerProfile {
  const cleanHex = (c: unknown, fallback: string) =>
    typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : fallback;
  const body =
    raw?.body === 'dominus' || raw?.body === 'fennec' || raw?.body === 'octane'
      ? raw.body
      : 'octane';
  const name =
    typeof raw?.name === 'string' && raw.name.trim().length > 0
      ? raw.name.trim().slice(0, 20)
      : 'PLAYER';
  return {
    name,
    body,
    bluePrimary: cleanHex(raw?.bluePrimary, '#0284c7'),
    blueAccent: cleanHex(raw?.blueAccent, '#38bdf8'),
    orangePrimary: cleanHex(raw?.orangePrimary, '#ea580c'),
    orangeAccent: cleanHex(raw?.orangeAccent, '#facc15'),
  };
}

function makeRoom(mode: OnlineRoomMode, hostId: string): RoomState {
  const code = genRoomCode();
  const room: RoomState = {
    code,
    mode,
    phase: 'waiting',
    hostId,
    blueScore: 0,
    orangeScore: 0,
    timeRemaining: MATCH_DURATION_SEC,
    isOvertime: false,
    countdown: 0,
    countdownAccum: 0,
    goalPauseTimer: 0,
    ball: { x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0 },
    lastTouchName: 'PLAYER',
    lastTouchTeam: 'blue',
    lastGoal: null,
    players: new Map(),
    tickCount: 0,
  };
  rooms.set(code, room);
  return room;
}

function chooseBalancedTeam(room: RoomState): 'blue' | 'orange' {
  let blue = 0;
  let orange = 0;
  for (const p of room.players.values()) {
    if (p.team === 'blue') blue += 1;
    else orange += 1;
  }
  return blue <= orange ? 'blue' : 'orange';
}

function assignKickoffPositions(room: RoomState): void {
  room.ball = { x: 0, y: BALL_RADIUS, z: 0, vx: 0, vy: 0, vz: 0 };
  const bluePlayers = Array.from(room.players.values()).filter((p) => p.team === 'blue');
  const orangePlayers = Array.from(room.players.values()).filter((p) => p.team === 'orange');

  const placeTeam = (list: ConnectedPlayer[], team: 'blue' | 'orange') => {
    const dir = team === 'blue' ? 1 : -1;
    const spots = [
      { x: 0, z: 36 * dir },
      { x: -14, z: 28 * dir },
      { x: 14, z: 28 * dir },
      { x: 0, z: 48 * dir },
    ];
    list.forEach((p, idx) => {
      const sp = spots[idx % spots.length];
      p.x = sp.x;
      p.y = 0;
      p.z = sp.z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.yaw = team === 'blue' ? 0 : Math.PI;
      p.pitch = 0;
      p.roll = 0;
      p.boosting = false;
    });
  };

  placeTeam(bluePlayers, 'blue');
  placeTeam(orangePlayers, 'orange');
}

function buildSnapshot(room: RoomState): OnlineRoomSnapshot {
  const list: OnlineCarSnapshot[] = [];
  for (const p of room.players.values()) {
    list.push({
      id: p.id,
      name: p.profile.name,
      team: p.team,
      body: p.profile.body,
      primaryColor: p.team === 'blue' ? p.profile.bluePrimary : p.profile.orangePrimary,
      accentColor: p.team === 'blue' ? p.profile.blueAccent : p.profile.orangeAccent,
      x: Number(p.x.toFixed(2)),
      y: Number(p.y.toFixed(2)),
      z: Number(p.z.toFixed(2)),
      vx: Number(p.vx.toFixed(2)),
      vy: Number(p.vy.toFixed(2)),
      vz: Number(p.vz.toFixed(2)),
      yaw: Number(p.yaw.toFixed(3)),
      pitch: Number(p.pitch.toFixed(3)),
      roll: Number(p.roll.toFixed(3)),
      boosting: p.boosting,
      isHost: p.id === room.hostId,
    });
  }
  return {
    code: room.code,
    mode: room.mode,
    phase: room.phase,
    hostId: room.hostId,
    blueScore: room.blueScore,
    orangeScore: room.orangeScore,
    timeRemaining: Math.max(0, Math.round(room.timeRemaining)),
    isOvertime: room.isOvertime,
    countdown: room.countdown,
    ball: {
      x: Number(room.ball.x.toFixed(2)),
      y: Number(room.ball.y.toFixed(2)),
      z: Number(room.ball.z.toFixed(2)),
      vx: Number(room.ball.vx.toFixed(2)),
      vy: Number(room.ball.vy.toFixed(2)),
      vz: Number(room.ball.vz.toFixed(2)),
    },
    players: list,
    lastGoal: room.lastGoal,
  };
}

function sendMsg(ws: WebSocket, msg: ServerToClientMsg): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: RoomState, msg: ServerToClientMsg): void {
  const raw = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(raw);
    }
  }
}

function leaveCurrentRoom(player: ConnectedPlayer, notify = true): void {
  if (!player.roomCode) return;
  const room = rooms.get(player.roomCode);
  player.roomCode = null;
  if (!room) return;
  room.players.delete(player.id);
  if (notify) {
    sendMsg(player.ws, { type: 'room:left' });
  }
  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === player.id) {
    const nextHost = room.players.keys().next().value;
    if (nextHost) room.hostId = nextHost;
  }
  broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
}

function joinRoom(player: ConnectedPlayer, room: RoomState): void {
  if (player.roomCode && player.roomCode !== room.code) {
    leaveCurrentRoom(player, false);
  }
  if (!room.players.has(player.id)) {
    player.team = chooseBalancedTeam(room);
    room.players.set(player.id, player);
  }
  player.roomCode = room.code;
  const dir = player.team === 'blue' ? 1 : -1;
  player.x = (Math.random() - 0.5) * 14;
  player.y = 0;
  player.z = 22 * dir;
  player.yaw = player.team === 'blue' ? 0 : Math.PI;
  player.pitch = 0;
  player.roll = 0;

  // In public rooms, jump straight into live match automatically (no waiting needed!)
  if (room.mode === 'public' && room.phase === 'waiting') {
    room.phase = 'countdown';
    room.countdown = 3;
    room.countdownAccum = 0;
    assignKickoffPositions(room);
  }

  const snap = buildSnapshot(room);
  sendMsg(player.ws, { type: 'room:joined', playerId: player.id, room: snap });
  broadcast(room, { type: 'room:state', room: snap });
}

function startRoomMatch(room: RoomState, resetScores = true): void {
  if (resetScores) {
    room.blueScore = 0;
    room.orangeScore = 0;
    room.timeRemaining = MATCH_DURATION_SEC;
    room.isOvertime = false;
  }
  room.lastGoal = null;
  room.goalPauseTimer = 0;
  room.phase = 'countdown';
  room.countdown = 3;
  room.countdownAccum = 0;
  assignKickoffPositions(room);
  broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
}

function findOrCreatePublicRoom(hostId: string): RoomState {
  // Prefer an active public room with open slots and the most players
  let best: RoomState | null = null;
  for (const room of rooms.values()) {
    if (room.mode !== 'public') continue;
    if (room.players.size >= MAX_ROOM_PLAYERS) continue;
    if (room.phase === 'ended') continue;
    if (!best || room.players.size > best.players.size) {
      best = room;
    }
  }
  if (best) return best;
  return makeRoom('public', hostId);
}

function stepRoom(room: RoomState, dt: number): void {
  room.tickCount += 1;

  if (room.phase === 'countdown') {
    room.countdownAccum += dt;
    if (room.countdownAccum >= 0.85) {
      room.countdownAccum = 0;
      room.countdown -= 1;
      if (room.countdown <= 0) {
        room.countdown = 0;
        room.phase = 'playing';
      }
      broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
    }
    return;
  }

  if (room.phase === 'goal') {
    room.goalPauseTimer -= dt;
    stepBallPhysics(room, dt * 0.35, false);
    if (room.goalPauseTimer <= 0) {
      if (room.isOvertime || room.timeRemaining <= 0) {
        room.phase = 'ended';
        broadcast(room, { type: 'room:ended', room: buildSnapshot(room) });
      } else {
        room.lastGoal = null;
        room.phase = 'countdown';
        room.countdown = 2;
        room.countdownAccum = 0;
        assignKickoffPositions(room);
        broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
      }
      return;
    }
    if (room.tickCount % BROADCAST_EVERY_TICKS === 0) {
      broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
    }
    return;
  }

  if (room.phase !== 'playing') {
    return;
  }

  // Match timer
  if (!room.isOvertime) {
    room.timeRemaining = Math.max(0, room.timeRemaining - dt);
    if (room.timeRemaining <= 0 && room.ball.y <= BALL_RADIUS + 0.5) {
      if (room.blueScore === room.orangeScore) {
        room.isOvertime = true;
      } else {
        room.phase = 'ended';
        broadcast(room, { type: 'room:ended', room: buildSnapshot(room) });
        return;
      }
    }
  }

  stepBallPhysics(room, dt, true);

  if (room.tickCount % BROADCAST_EVERY_TICKS === 0) {
    broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
  }
}

function stepBallPhysics(room: RoomState, dt: number, checkGoals: boolean): void {
  const b = room.ball;
  const gravity = -24;
  b.vy += gravity * dt;

  // Air drag
  const drag = Math.pow(0.992, dt * 60);
  b.vx *= drag;
  b.vz *= drag;

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  // Floor & ceiling bounce
  if (b.y < BALL_RADIUS) {
    b.y = BALL_RADIUS;
    if (Math.abs(b.vy) > 1.2) b.vy = -b.vy * 0.72;
    else b.vy = 0;
    b.vx *= 0.99;
    b.vz *= 0.99;
  } else if (b.y > FIELD_HEIGHT - BALL_RADIUS) {
    b.y = FIELD_HEIGHT - BALL_RADIUS;
    b.vy = -Math.abs(b.vy) * 0.78;
  }

  // Side walls
  if (Math.abs(b.x) > FIELD_HALF_W - BALL_RADIUS) {
    b.x = Math.sign(b.x) * (FIELD_HALF_W - BALL_RADIUS);
    b.vx = -b.vx * 0.8;
  }

  // 45-degree chamfered corner walls
  const maxCornerSum = FIELD_HALF_W + FIELD_HALF_L - FIELD_CORNER_CUT - BALL_RADIUS * Math.SQRT2;
  const cornerSum = Math.abs(b.x) + Math.abs(b.z);
  if (cornerSum > maxCornerSum) {
    const nx = -Math.sign(b.x || 1) * INV_SQRT2;
    const nz = -Math.sign(b.z || 1) * INV_SQRT2;
    const pen = (cornerSum - maxCornerSum) * INV_SQRT2;
    b.x += nx * pen;
    b.z += nz * pen;
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      b.vx -= 1.8 * vn * nx;
      b.vz -= 1.8 * vn * nz;
    }
  }

  // Goal & back walls
  const inGoalMouthX = Math.abs(b.x) < GOAL_HALF_W - BALL_RADIUS * 0.35;
  const inGoalMouthY = b.y < GOAL_HEIGHT - BALL_RADIUS * 0.25;

  if (Math.abs(b.z) > FIELD_HALF_L - BALL_RADIUS) {
    if (inGoalMouthX && inGoalMouthY) {
      if (checkGoals && Math.abs(b.z) > FIELD_HALF_L + BALL_RADIUS * 0.65) {
        const scoringTeam: 'blue' | 'orange' = b.z < 0 ? 'blue' : 'orange';
        if (scoringTeam === 'blue') room.blueScore += 1;
        else room.orangeScore += 1;
        const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
        const goal: OnlineGoalEvent = {
          scorer: room.lastTouchName,
          team: scoringTeam,
          speedKph: Math.max(25, Math.round(speed * 3.1)),
        };
        room.lastGoal = goal;
        room.phase = 'goal';
        room.goalPauseTimer = 2.6;
        broadcast(room, { type: 'room:goal', goal, room: buildSnapshot(room) });
        return;
      }
      if (Math.abs(b.z) > FIELD_HALF_L + GOAL_DEPTH - BALL_RADIUS) {
        b.z = Math.sign(b.z) * (FIELD_HALF_L + GOAL_DEPTH - BALL_RADIUS);
        b.vz = -b.vz * 0.4;
      }
    } else {
      b.z = Math.sign(b.z) * (FIELD_HALF_L - BALL_RADIUS);
      b.vz = -b.vz * 0.8;
    }
  }

  // Authoritative car-ball collisions from validated player transforms
  for (const p of room.players.values()) {
    const cx = p.x;
    const cy = p.y + 0.95;
    const cz = p.z;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dz = b.z - cz;
    const distSq = dx * dx + dy * dy + dz * dz;
    const minDist = BALL_RADIUS + 2.05;
    if (distSq < minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;
      const overlap = minDist - dist;
      b.x += nx * overlap;
      b.y += ny * overlap;
      b.z += nz * overlap;

      const relVx = b.vx - p.vx;
      const relVy = b.vy - p.vy;
      const relVz = b.vz - p.vz;
      const vn = relVx * nx + relVy * ny + relVz * nz;
      if (vn < 0) {
        const hitBoost = p.boosting ? 1.38 : 1.15;
        b.vx -= (1 + 0.72) * vn * nx;
        b.vy -= (1 + 0.72) * vn * ny;
        b.vz -= (1 + 0.72) * vn * nz;
        b.vx += p.vx * 0.42 * hitBoost;
        b.vy += Math.max(2.2, p.vy * 0.3 + 2.6);
        b.vz += p.vz * 0.42 * hitBoost;

        const maxSpd = 56;
        const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
        if (spd > maxSpd) {
          const s = maxSpd / spd;
          b.vx *= s;
          b.vy *= s;
          b.vz *= s;
        }
        room.lastTouchName = p.profile.name;
        room.lastTouchTeam = p.team;
        p.lastTouchAt = Date.now();
      }
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/online/status', (_req, res) => {
    let publicPlayers = 0;
    let publicRooms = 0;
    let privateRooms = 0;
    for (const r of rooms.values()) {
      if (r.mode === 'public') {
        publicRooms += 1;
        publicPlayers += r.players.size;
      } else {
        privateRooms += 1;
      }
    }
    res.json({ publicPlayers, publicRooms, privateRooms, totalPlayers: players.size });
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const id = `p_${Date.now().toString(36)}_${nextPlayerSeq++}`;
    const player: ConnectedPlayer = {
      id,
      ws,
      roomCode: null,
      profile: sanitizeProfile(),
      team: 'blue',
      x: 0,
      y: 0,
      z: 22,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      boosting: false,
      lastTouchAt: 0,
    };
    players.set(id, player);

    ws.on('message', (data) => {
      let msg: ClientToServerMsg;
      try {
        msg = JSON.parse(data.toString()) as ClientToServerMsg;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'join_public') {
        player.profile = sanitizeProfile(msg.profile);
        const room = findOrCreatePublicRoom(player.id);
        joinRoom(player, room);
      } else if (msg.type === 'create_private') {
        player.profile = sanitizeProfile(msg.profile);
        const room = makeRoom('private', player.id);
        joinRoom(player, room);
      } else if (msg.type === 'join_private') {
        player.profile = sanitizeProfile(msg.profile);
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, {
            type: 'room:error',
            messageAr: 'لم يتم العثور على سيرفر بهذا الكود. تأكد من الكود وحاول مرة أخرى.',
            messageEn: 'Room not found. Double-check the room code.',
          });
          return;
        }
        if (room.players.size >= MAX_ROOM_PLAYERS && !room.players.has(player.id)) {
          sendMsg(ws, {
            type: 'room:error',
            messageAr: 'السيرفر ممتلئ (الحد الأقصى 8 لاعبين).',
            messageEn: 'Room is full (max 8 players).',
          });
          return;
        }
        joinRoom(player, room);
      } else if (msg.type === 'switch_team') {
        const room = player.roomCode ? rooms.get(player.roomCode) : null;
        if (!room) return;
        player.team = player.team === 'blue' ? 'orange' : 'blue';
        broadcast(room, { type: 'room:state', room: buildSnapshot(room) });
      } else if (msg.type === 'start_match') {
        const room = player.roomCode ? rooms.get(player.roomCode) : null;
        if (!room) return;
        if (room.hostId !== player.id && room.mode === 'private') return;
        startRoomMatch(room, true);
      } else if (msg.type === 'restart_match') {
        const room = player.roomCode ? rooms.get(player.roomCode) : null;
        if (!room) return;
        startRoomMatch(room, true);
      } else if (msg.type === 'leave_room') {
        leaveCurrentRoom(player, true);
      } else if (msg.type === 'car:state') {
        const st: ClientCarStatePayload = msg.state;
        if (!st) return;
        player.x = clamp(st.x, -FIELD_HALF_W + 1, FIELD_HALF_W - 1);
        player.y = clamp(st.y, 0, FIELD_HEIGHT);
        player.z = clamp(st.z, -FIELD_HALF_L - GOAL_DEPTH + 1, FIELD_HALF_L + GOAL_DEPTH - 1);
        player.vx = clamp(st.vx, -65, 65);
        player.vy = clamp(st.vy, -55, 55);
        player.vz = clamp(st.vz, -65, 65);
        player.yaw = Number.isFinite(st.yaw) ? st.yaw : 0;
        player.pitch = clamp(st.pitch, -Math.PI, Math.PI);
        player.roll = clamp(st.roll, -Math.PI * 2, Math.PI * 2);
        player.boosting = Boolean(st.boosting);
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(player, false);
      players.delete(id);
    });
  });

  setInterval(() => {
    const dt = TICK_RATE_MS / 1000;
    for (const room of rooms.values()) {
      stepRoom(room, dt);
    }
  }, TICK_RATE_MS);

  server.listen(port, '0.0.0.0', () => {
    console.log(`Rocket League server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
