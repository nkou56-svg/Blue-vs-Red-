import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ARENA_W = 1280;
const ARENA_H = 720;
const HORIZON_Y = 152;
const MAX_PLAYERS = 4;
const TICK_RATE = 30;
const TICK_DT = 1 / TICK_RATE;

const SLOT_COLORS = ['#1E6FF5', '#0EA5E9', '#6366F1', '#14B8A6'];
const ALLOWED_AVATAR_COLORS = new Set([
  '#1E6FF5',
  '#0EA5E9',
  '#6366F1',
  '#14B8A6',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#EC4899',
]);
const ALLOWED_HATS = new Set(['none', 'cowboy', 'crown', 'bandana', 'spikes', 'headphones']);
const ALLOWED_EYES = new Set(['oval', 'cool', 'happy', 'fierce', 'stars']);
const ALLOWED_MOUTHS = new Set(['smile', 'grin', 'smirk', 'open', 'mustache']);
const ALLOWED_GUNS = new Set(['classic', 'gold', 'crimson', 'cyber']);

interface AvatarConfig {
  color: string;
  hat: string;
  eyes: string;
  mouth: string;
  gun: string;
}

const MOODS = ['angry', 'mischievous', 'fierce', 'shocked'] as const;
type Mood = (typeof MOODS)[number];

interface ServerInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  shoot: boolean;
  aimAngle: number;
}

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  name: string;
  slot: number;
  color: string;
  avatar: AvatarConfig;
  x: number;
  y: number;
  width: number;
  height: number;
  aimAngle: number;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  shootCooldown: number;
  gunRecoil: number;
  muzzleFlashTimer: number;
  walkPhase: number;
  kills: number;
  score: number;
  alive: boolean;
  input: ServerInput;
}

interface ServerEnemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  mood: Mood;
  wobblePhase: number;
  spawnAnim: number;
}

interface ServerTelegraph {
  id: number;
  x: number;
  y: number;
  timer: number;
  duration: number;
  width: number;
  height: number;
  speed: number;
  mood: Mood;
}

interface ServerBandage {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
  spawnAnim: number;
}

interface ServerBullet {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

interface ServerEvent {
  type: 'shoot' | 'hit' | 'hurt' | 'heal' | 'bandage' | 'gameover' | 'milestone' | 'hardmode';
  x: number;
  y: number;
  playerId?: string;
}

interface Room {
  code: string;
  hostId: string;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  score: number;
  bestScore: number;
  kills: number;
  elapsed: number;
  spawnTimer: number;
  nextEntityId: number;
  players: ServerPlayer[];
  enemies: ServerEnemy[];
  telegraphs: ServerTelegraph[];
  bandages: ServerBandage[];
  bullets: ServerBullet[];
  pendingEvents: ServerEvent[];
}

const rooms = new Map<string, Room>();
const clientRoomMap = new Map<WebSocket, { roomCode: string; playerId: string }>();
const allSockets = new Set<WebSocket>();

let clientIdCounter = 1;

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sanitizeName(raw: unknown, fallbackSlot: number): string {
  if (typeof raw !== 'string') return `Player ${fallbackSlot + 1}`;
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 14);
  return trimmed.length > 0 ? trimmed : `Player ${fallbackSlot + 1}`;
}

function sanitizeAvatar(raw: unknown, fallbackColor: string): AvatarConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const color =
    typeof obj.color === 'string' && ALLOWED_AVATAR_COLORS.has(obj.color)
      ? obj.color
      : fallbackColor;
  const hat = typeof obj.hat === 'string' && ALLOWED_HATS.has(obj.hat) ? obj.hat : 'none';
  const eyes = typeof obj.eyes === 'string' && ALLOWED_EYES.has(obj.eyes) ? obj.eyes : 'oval';
  const mouth =
    typeof obj.mouth === 'string' && ALLOWED_MOUTHS.has(obj.mouth) ? obj.mouth : 'smile';
  const gun = typeof obj.gun === 'string' && ALLOWED_GUNS.has(obj.gun) ? obj.gun : 'classic';
  return { color, hat, eyes, mouth, gun };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getRoomSummaries() {
  const list: Array<{
    code: string;
    hostName: string;
    playerCount: number;
    maxPlayers: number;
    status: Room['status'];
  }> = [];

  for (const room of rooms.values()) {
    const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
    list.push({
      code: room.code,
      hostName: host ? host.name : 'Host',
      playerCount: room.players.length,
      maxPlayers: MAX_PLAYERS,
      status: room.status,
    });
  }
  return list;
}

function broadcastRoomList(): void {
  const payload = { type: 'rooms:list', rooms: getRoomSummaries() };
  for (const ws of allSockets) {
    sendJson(ws, payload);
  }
}

function serializeRoom(room: Room, includeEvents: boolean) {
  return {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    score: room.score,
    bestScore: room.bestScore,
    kills: room.kills,
    elapsed: room.elapsed,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      slot: p.slot,
      color: p.color,
      avatar: p.avatar,
      x: p.x,
      y: p.y,
      aimAngle: p.aimAngle,
      hearts: p.hearts,
      maxHearts: p.maxHearts,
      invulnTimer: p.invulnTimer,
      gunRecoil: p.gunRecoil,
      muzzleFlashTimer: p.muzzleFlashTimer,
      walkPhase: p.walkPhase,
      kills: p.kills,
      score: p.score,
      alive: p.alive,
    })),
    enemies: room.enemies,
    telegraphs: room.telegraphs.map((t) => ({
      id: t.id,
      x: t.x,
      y: t.y,
      timer: t.timer,
      duration: t.duration,
      height: t.height,
    })),
    bandages: room.bandages,
    bullets: room.bullets.map((b) => ({
      id: b.id,
      x: b.x,
      y: b.y,
      prevX: b.prevX,
      prevY: b.prevY,
      radius: b.radius,
    })),
    events: includeEvents ? room.pendingEvents : [],
  };
}

function broadcastRoomState(room: Room, includeEvents = false): void {
  const snapshot = serializeRoom(room, includeEvents);
  const payload = { type: 'room:state', room: snapshot };
  for (const p of room.players) {
    sendJson(p.ws, payload);
  }
  if (includeEvents) {
    room.pendingEvents = [];
  }
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return (
    ax - aw / 2 < bx + bw / 2 &&
    ax + aw / 2 > bx - bw / 2 &&
    ay - ah / 2 < by + bh / 2 &&
    ay + ah / 2 > by - bh / 2
  );
}

function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  pad: number
): boolean {
  const halfW = rw / 2 + pad;
  const halfH = rh / 2 + pad;
  const minX = rx - halfW;
  const maxX = rx + halfW;
  const minY = ry - halfH;
  const maxY = ry + halfH;

  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const checks: [number, number][] = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dy, y1 - minY],
    [dy, maxY - y1],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function spawnEnemyInRoom(room: Room, immediate: boolean): void {
  const padX = 40;
  const minY = HORIZON_Y + 48;
  const maxY = ARENA_H - 40;

  let sx = ARENA_W * 0.5;
  let sy = ARENA_H * 0.5;

  for (let attempt = 0; attempt < 12; attempt++) {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) {
      sx = padX + Math.random() * 40;
      sy = minY + Math.random() * (maxY - minY);
    } else if (side === 1) {
      sx = ARENA_W - padX - Math.random() * 40;
      sy = minY + Math.random() * (maxY - minY);
    } else if (side === 2) {
      sx = padX + Math.random() * (ARENA_W - padX * 2);
      sy = maxY - Math.random() * 26;
    } else {
      sx = padX + Math.random() * (ARENA_W - padX * 2);
      sy = minY + Math.random() * 32;
    }

    const farFromAll = room.players.every(
      (p) => !p.alive || Math.hypot(sx - p.x, sy - p.y) > 200
    );
    if (farFromAll) break;
  }

  const difficulty = Math.min(1, room.elapsed / 75);
  const extraPlayers = Math.max(0, room.players.length - 1);
  const hardBonus = room.score >= 100 ? 1 + Math.min(1.2, (room.score - 100) / 150) : 0;
  const sizeScale = 0.92 + Math.random() * 0.2;
  const speed =
    110 +
    difficulty * 65 +
    extraPlayers * 24 +
    hardBonus * 42 +
    Math.random() * 35;
  const mood = MOODS[Math.floor(Math.random() * MOODS.length)];
  const w = Math.round(38 * sizeScale);
  const h = Math.round(52 * sizeScale);
  const telegraphDur = Math.max(
    0.26,
    0.48 - extraPlayers * 0.045 - (room.score >= 100 ? 0.12 : 0)
  );

  if (immediate) {
    room.enemies.push({
      id: room.nextEntityId++,
      x: sx,
      y: sy,
      width: w,
      height: h,
      speed,
      mood,
      wobblePhase: Math.random() * Math.PI * 2,
      spawnAnim: 0.25,
    });
  } else {
    room.telegraphs.push({
      id: room.nextEntityId++,
      x: sx,
      y: sy,
      timer: telegraphDur,
      duration: telegraphDur,
      width: w,
      height: h,
      speed,
      mood,
    });
  }
}

function getSpawnPosition(slot: number): { x: number; y: number } {
  const offsets = [
    { x: ARENA_W * 0.42, y: ARENA_H * 0.56 },
    { x: ARENA_W * 0.58, y: ARENA_H * 0.56 },
    { x: ARENA_W * 0.42, y: ARENA_H * 0.7 },
    { x: ARENA_W * 0.58, y: ARENA_H * 0.7 },
  ];
  return offsets[slot % offsets.length];
}

function startRoomMatch(room: Room): void {
  room.status = 'PLAYING';
  room.score = 0;
  room.kills = 0;
  room.elapsed = 0;
  room.spawnTimer = 0.75;
  room.enemies = [];
  room.telegraphs = [];
  room.bandages = [];
  room.bullets = [];
  room.pendingEvents = [];

  room.players.forEach((p, idx) => {
    p.slot = idx;
    p.color = SLOT_COLORS[idx % SLOT_COLORS.length];
    const pos = getSpawnPosition(idx);
    p.x = pos.x;
    p.y = pos.y;
    p.hearts = 3;
    p.maxHearts = 3;
    p.invulnTimer = 0;
    p.shootCooldown = 0.14;
    p.gunRecoil = 0;
    p.muzzleFlashTimer = 0;
    p.walkPhase = 0;
    p.kills = 0;
    p.score = 0;
    p.alive = true;
  });

  const initialCount =
    room.players.length > 1 ? 3 + room.players.length * 2 : 3;
  for (let i = 0; i < initialCount; i++) {
    spawnEnemyInRoom(room, true);
  }

  broadcastRoomState(room, false);
  broadcastRoomList();
}

function leaveCurrentRoom(ws: WebSocket): void {
  const membership = clientRoomMap.get(ws);
  if (!membership) return;

  clientRoomMap.delete(ws);
  const room = rooms.get(membership.roomCode);
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== membership.playerId);

  if (room.players.length === 0) {
    rooms.delete(room.code);
  } else {
    // Reassign slots cleanly if in lobby
    if (room.status === 'LOBBY') {
      room.players.forEach((p, idx) => {
        p.slot = idx;
        p.color = SLOT_COLORS[idx % SLOT_COLORS.length];
      });
    }
    if (room.hostId === membership.playerId) {
      room.hostId = room.players[0].id;
    }
    if (room.status === 'PLAYING' && room.players.every((p) => !p.alive)) {
      room.status = 'GAME_OVER';
      room.pendingEvents.push({ type: 'gameover', x: ARENA_W / 2, y: ARENA_H / 2 });
    }
    broadcastRoomState(room, true);
  }

  broadcastRoomList();
}

function stepRoom(room: Room, dt: number): void {
  if (room.status !== 'PLAYING') return;

  room.elapsed += dt;

  // Update players
  for (const p of room.players) {
    p.gunRecoil = Math.max(0, p.gunRecoil - dt * 48);
    p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.shootCooldown = Math.max(0, p.shootCooldown - dt);

    if (!p.alive) continue;

    p.aimAngle = p.input.aimAngle;

    let mx = 0;
    let my = 0;
    if (p.input.up) my -= 1;
    if (p.input.down) my += 1;
    if (p.input.left) mx -= 1;
    if (p.input.right) mx += 1;

    if (mx !== 0 && my !== 0) {
      const inv = 1 / Math.SQRT2;
      mx *= inv;
      my *= inv;
    }

    const speed = 315;
    p.x += mx * speed * dt;
    p.y += my * speed * dt;

    p.x = Math.max(p.width / 2 + 16, Math.min(ARENA_W - p.width / 2 - 16, p.x));
    p.y = Math.max(
      HORIZON_Y + p.height * 0.45,
      Math.min(ARENA_H - p.height / 2 - 14, p.y)
    );

    p.walkPhase = mx !== 0 || my !== 0 ? p.walkPhase + dt * 15 : 0;

    if (p.input.shoot && p.shootCooldown <= 0) {
      const barrelLen = p.width * 0.42 + 24;
      const bx = p.x + Math.cos(p.aimAngle) * barrelLen;
      const by = p.y + 4 + Math.sin(p.aimAngle) * barrelLen;
      const bulletSpeed = 780;

      room.bullets.push({
        id: room.nextEntityId++,
        ownerId: p.id,
        x: bx,
        y: by,
        prevX: bx - Math.cos(p.aimAngle) * 14,
        prevY: by - Math.sin(p.aimAngle) * 14,
        vx: Math.cos(p.aimAngle) * bulletSpeed,
        vy: Math.sin(p.aimAngle) * bulletSpeed,
        radius: 6.5,
        life: 1.8,
      });

      p.shootCooldown = 0.17;
      p.gunRecoil = 7;
      p.muzzleFlashTimer = 0.065;
      room.pendingEvents.push({ type: 'shoot', x: bx, y: by, playerId: p.id });
    }
  }

  // Spawn telegraphs (harder when playing with other people and at 100+ points)
  const difficulty = Math.min(1, room.elapsed / 75);
  const extraPlayers = Math.max(0, room.players.length - 1);
  const hardBonus = room.score >= 100 ? 1 + Math.min(1.2, (room.score - 100) / 150) : 0;
  const playerScale = 1 + extraPlayers * 0.65;
  const maxClones = Math.round((9 + difficulty * 18 + hardBonus * 10) * playerScale);
  const squadPace = 1 + extraPlayers * 0.55;
  const scorePace =
    room.score >= 100 ? Math.max(0.48, 0.68 - Math.min(0.2, (room.score - 100) * 0.0012)) : 1;
  const spawnInterval = Math.max(
    0.14,
    ((1.45 - difficulty * 1.0) / squadPace) * scorePace
  );

  room.spawnTimer -= dt;
  const activeCount = room.enemies.length + room.telegraphs.length;
  if (room.spawnTimer <= 0 && activeCount < maxClones) {
    const batchCount =
      1 +
      (extraPlayers >= 1 ? 1 : 0) +
      (extraPlayers >= 3 ? 1 : 0) +
      (room.score >= 100 ? 1 : 0);
    const toSpawn = Math.min(batchCount, maxClones - activeCount);
    for (let s = 0; s < toSpawn; s++) {
      spawnEnemyInRoom(room, false);
    }
    room.spawnTimer = spawnInterval;
  }

  // Update telegraphs
  for (let i = room.telegraphs.length - 1; i >= 0; i--) {
    const t = room.telegraphs[i];
    t.timer -= dt;
    if (t.timer <= 0) {
      room.enemies.push({
        id: t.id,
        x: t.x,
        y: t.y,
        width: t.width,
        height: t.height,
        speed: t.speed,
        mood: t.mood,
        wobblePhase: Math.random() * Math.PI * 2,
        spawnAnim: 0.2,
      });
      room.telegraphs.splice(i, 1);
    }
  }

  // Update bullets
  for (let i = room.bullets.length - 1; i >= 0; i--) {
    const b = room.bullets[i];
    b.prevX = b.x;
    b.prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    if (
      b.life <= 0 ||
      b.x < -40 ||
      b.x > ARENA_W + 40 ||
      b.y < HORIZON_Y - 25 ||
      b.y > ARENA_H + 40
    ) {
      room.bullets.splice(i, 1);
      continue;
    }

    let hitIdx = -1;
    for (let j = room.enemies.length - 1; j >= 0; j--) {
      const e = room.enemies[j];
      if (
        segmentIntersectsRect(
          b.prevX,
          b.prevY,
          b.x,
          b.y,
          e.x,
          e.y,
          e.width,
          e.height,
          b.radius * 0.75
        )
      ) {
        hitIdx = j;
        break;
      }
    }

    if (hitIdx !== -1) {
      const victim = room.enemies[hitIdx];
      room.enemies.splice(hitIdx, 1);
      room.bullets.splice(i, 1);

      const prevScore = room.score;
      const prevTier = Math.floor(prevScore / 50);
      room.score += 1;
      room.kills += 1;
      const shooter = room.players.find((pl) => pl.id === b.ownerId);
      if (shooter) {
        shooter.kills += 1;
        shooter.score += 1;
      }
      if (room.score > room.bestScore) {
        room.bestScore = room.score;
      }
      if (Math.floor(room.score / 50) > prevTier) {
        room.pendingEvents.push({
          type: 'milestone',
          x: ARENA_W * 0.5,
          y: HORIZON_Y + 34,
        });
      }
      if (prevScore < 100 && room.score >= 100) {
        room.pendingEvents.push({
          type: 'hardmode',
          x: ARENA_W * 0.5,
          y: HORIZON_Y + 72,
        });
      }
      room.pendingEvents.push({ type: 'hit', x: victim.x, y: victim.y });
    }
  }

  // Update enemies (chase nearest alive player)
  const alivePlayers = room.players.filter((p) => p.alive);
  for (let i = 0; i < room.enemies.length; i++) {
    const e = room.enemies[i];
    e.spawnAnim = Math.min(1, e.spawnAnim + dt * 5.5);
    e.wobblePhase += dt * 11;

    if (alivePlayers.length === 0) continue;

    let target = alivePlayers[0];
    let bestDist = Math.hypot(target.x - e.x, target.y - e.y);
    for (let k = 1; k < alivePlayers.length; k++) {
      const cand = alivePlayers[k];
      const d = Math.hypot(cand.x - e.x, cand.y - e.y);
      if (d < bestDist) {
        bestDist = d;
        target = cand;
      }
    }

    const dx = target.x - e.x;
    const dy = target.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    let steerX = dx / dist;
    let steerY = dy / dist;

    for (let j = 0; j < room.enemies.length; j++) {
      if (i === j) continue;
      const other = room.enemies[j];
      const sdx = e.x - other.x;
      const sdy = e.y - other.y;
      const sdist = Math.hypot(sdx, sdy);
      const minSep = 42;
      if (sdist > 0.01 && sdist < minSep) {
        const push = ((minSep - sdist) / minSep) * 1.1;
        steerX += (sdx / sdist) * push;
        steerY += (sdy / sdist) * push;
      }
    }

    const steerLen = Math.hypot(steerX, steerY) || 1;
    const chaseSpeedMult =
      (1 + extraPlayers * 0.14) *
      (room.score >= 100 ? 1.18 + Math.min(0.24, (room.score - 100) * 0.0015) : 1);
    e.x += (steerX / steerLen) * e.speed * chaseSpeedMult * dt;
    e.y += (steerY / steerLen) * e.speed * chaseSpeedMult * dt;

    e.x = Math.max(e.width / 2 + 8, Math.min(ARENA_W - e.width / 2 - 8, e.x));
    e.y = Math.max(
      HORIZON_Y + e.height * 0.42,
      Math.min(ARENA_H - e.height / 2 - 8, e.y)
    );

    // Check overlap against any alive player
    for (const p of alivePlayers) {
      if (
        p.invulnTimer <= 0 &&
        rectsOverlap(
          p.x,
          p.y,
          p.width * 0.84,
          p.height * 0.84,
          e.x,
          e.y,
          e.width * 0.86,
          e.height * 0.86
        )
      ) {
        const prevHearts = p.hearts;
        p.hearts = Math.max(0, p.hearts - 1);
        p.invulnTimer = 1.15;
        if (p.hearts <= 0) {
          p.alive = false;
        }

        const kx = (e.x - p.x) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
        const ky = (e.y - p.y) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
        e.x += kx * 44;
        e.y += ky * 44;

        room.pendingEvents.push({ type: 'hurt', x: p.x, y: p.y, playerId: p.id });

        // Drop bandage when a player drops to 1 heart
        if (prevHearts > 1 && p.hearts === 1 && room.bandages.length < 2) {
          const angle = Math.random() * Math.PI * 2;
          const dropDist = 115 + Math.random() * 55;
          const bx = Math.max(56, Math.min(ARENA_W - 56, p.x + Math.cos(angle) * dropDist));
          const by = Math.max(
            HORIZON_Y + 52,
            Math.min(ARENA_H - 52, p.y + Math.sin(angle) * dropDist)
          );
          room.bandages.push({
            id: room.nextEntityId++,
            x: bx,
            y: by,
            width: 38,
            height: 20,
            bobPhase: 0,
            spawnAnim: 0.2,
          });
          room.pendingEvents.push({ type: 'bandage', x: bx, y: by });
        }

        break;
      }
    }
  }

  // Update & collect bandages
  for (let i = room.bandages.length - 1; i >= 0; i--) {
    const band = room.bandages[i];
    band.bobPhase += dt * 4.5;
    band.spawnAnim = Math.min(1, band.spawnAnim + dt * 6);

    for (const p of room.players) {
      if (
        p.alive &&
        p.hearts === 1 &&
        rectsOverlap(
          p.x,
          p.y,
          p.width + 6,
          p.height + 6,
          band.x,
          band.y,
          band.width,
          band.height
        )
      ) {
        p.hearts = Math.min(p.maxHearts, p.hearts + 1);
        room.bandages.splice(i, 1);
        room.pendingEvents.push({ type: 'heal', x: p.x, y: p.y, playerId: p.id });
        break;
      }
    }
  }

  // Check if all players in room lost all hearts
  if (room.players.length > 0 && room.players.every((p) => !p.alive)) {
    room.status = 'GAME_OVER';
    room.pendingEvents.push({ type: 'gameover', x: ARENA_W / 2, y: ARENA_H / 2 });
    broadcastRoomList();
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    allSockets.add(ws);
    const myPlayerId = `p_${clientIdCounter++}`;
    sendJson(ws, { type: 'welcome', playerId: myPlayerId, rooms: getRoomSummaries() });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'rooms:get') {
        sendJson(ws, { type: 'rooms:list', rooms: getRoomSummaries() });
        return;
      }

      if (msg.type === 'room:create') {
        leaveCurrentRoom(ws);
        const code = makeRoomCode();
        const name = sanitizeName(msg.name, 0);
        const pos = getSpawnPosition(0);

        const hostAvatar = sanitizeAvatar(msg.avatar, SLOT_COLORS[0]);

        const hostPlayer: ServerPlayer = {
          id: myPlayerId,
          ws,
          name,
          slot: 0,
          color: SLOT_COLORS[0],
          avatar: hostAvatar,
          x: pos.x,
          y: pos.y,
          width: 46,
          height: 62,
          aimAngle: 0,
          hearts: 3,
          maxHearts: 3,
          invulnTimer: 0,
          shootCooldown: 0,
          gunRecoil: 0,
          muzzleFlashTimer: 0,
          walkPhase: 0,
          kills: 0,
          score: 0,
          alive: true,
          input: { up: false, down: false, left: false, right: false, shoot: false, aimAngle: 0 },
        };

        const room: Room = {
          code,
          hostId: myPlayerId,
          status: 'LOBBY',
          score: 0,
          bestScore: 0,
          kills: 0,
          elapsed: 0,
          spawnTimer: 0.75,
          nextEntityId: 1,
          players: [hostPlayer],
          enemies: [],
          telegraphs: [],
          bandages: [],
          bullets: [],
          pendingEvents: [],
        };

        rooms.set(code, room);
        clientRoomMap.set(ws, { roomCode: code, playerId: myPlayerId });
        broadcastRoomState(room, false);
        broadcastRoomList();
        return;
      }

      if (msg.type === 'room:join') {
        const requestedCode =
          typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const room = rooms.get(requestedCode);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${requestedCode}" not found.` });
          return;
        }
        if (room.players.length >= MAX_PLAYERS) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Room is full (max 4 players).',
          });
          return;
        }

        leaveCurrentRoom(ws);
        const slot = room.players.length;
        const name = sanitizeName(msg.name, slot);
        const pos = getSpawnPosition(slot);

        const slotColor = SLOT_COLORS[slot % SLOT_COLORS.length];
        const joinedAvatar = sanitizeAvatar(msg.avatar, slotColor);

        const joinedPlayer: ServerPlayer = {
          id: myPlayerId,
          ws,
          name,
          slot,
          color: slotColor,
          avatar: joinedAvatar,
          x: pos.x,
          y: pos.y,
          width: 46,
          height: 62,
          aimAngle: 0,
          hearts: 3,
          maxHearts: 3,
          invulnTimer: 1.0,
          shootCooldown: 0.14,
          gunRecoil: 0,
          muzzleFlashTimer: 0,
          walkPhase: 0,
          kills: 0,
          score: 0,
          alive: room.status !== 'GAME_OVER',
          input: { up: false, down: false, left: false, right: false, shoot: false, aimAngle: 0 },
        };

        room.players.push(joinedPlayer);
        clientRoomMap.set(ws, { roomCode: room.code, playerId: myPlayerId });
        broadcastRoomState(room, false);
        broadcastRoomList();
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(ws);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      if (msg.type === 'avatar:update') {
        const membership = clientRoomMap.get(ws);
        if (!membership) return;
        const room = rooms.get(membership.roomCode);
        if (!room) return;
        const player = room.players.find((p) => p.id === membership.playerId);
        if (!player) return;
        player.avatar = sanitizeAvatar(msg.avatar, player.color);
        broadcastRoomState(room, false);
        return;
      }

      if (msg.type === 'room:start' || msg.type === 'room:restart') {
        const membership = clientRoomMap.get(ws);
        if (!membership) return;
        const room = rooms.get(membership.roomCode);
        if (!room) return;
        startRoomMatch(room);
        return;
      }

      if (msg.type === 'input') {
        const membership = clientRoomMap.get(ws);
        if (!membership) return;
        const room = rooms.get(membership.roomCode);
        if (!room) return;
        const player = room.players.find((p) => p.id === membership.playerId);
        if (!player) return;

        const data = msg.input as Partial<ServerInput> | undefined;
        if (!data) return;
        player.input = {
          up: Boolean(data.up),
          down: Boolean(data.down),
          left: Boolean(data.left),
          right: Boolean(data.right),
          shoot: Boolean(data.shoot),
          aimAngle: typeof data.aimAngle === 'number' && Number.isFinite(data.aimAngle)
            ? data.aimAngle
            : player.input.aimAngle,
        };
      }
    });

    ws.on('close', () => {
      allSockets.delete(ws);
      leaveCurrentRoom(ws);
    });
  });

  // Authoritative 30Hz Multiplayer Simulation Tick
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.status === 'PLAYING') {
        stepRoom(room, TICK_DT);
        broadcastRoomState(room, true);
      }
    }
  }, Math.round(1000 / TICK_RATE));

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BLUE VS RED server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
