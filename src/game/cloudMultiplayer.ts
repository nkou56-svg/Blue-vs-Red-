import {
  Timestamp,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  MP_ARENA_HEIGHT,
  MP_ARENA_WIDTH,
  MP_HORIZON_Y,
  MP_MAX_PLAYERS,
  MpBandage,
  MpBullet,
  MpEnemy,
  MpGameEvent,
  MpPlayer,
  MpRoomSnapshot,
  MpTelegraph,
  PLAYER_SLOT_COLORS,
  RoomSummary,
} from './multiplayerTypes';
import { AvatarConfig, DEFAULT_AVATAR, RedMood } from './types';

const ALLOWED_COLORS = new Set([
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
const MOODS: RedMood[] = ['angry', 'mischievous', 'fierce', 'shocked'];

export interface CloudPlayerInputDoc {
  uid: string;
  roomId: string;
  name: string;
  slot: number;
  avatar: AvatarConfig;
  x: number;
  y: number;
  aimAngle: number;
  shooting: boolean;
  walkPhase: number;
}

export interface CloudRoomDoc {
  code: string;
  hostUid: string;
  hostName: string;
  visibility: 'public';
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER' | 'CLOSED';
  playerUids: string[];
  score: number;
  bestScore: number;
  kills: number;
  elapsed: number;
  enemies: Array<MpEnemy & { speed?: number }>;
  telegraphs: Array<MpTelegraph & { width?: number; speed?: number; mood?: RedMood }>;
  bandages: MpBandage[];
  bullets: Array<MpBullet & { vx?: number; vy?: number; life?: number; ownerId?: string }>;
  playerStates: MpPlayer[];
  events: MpGameEvent[];
  updatedAt?: Timestamp | null;
}

export function sanitizeName(raw: string, fallback = 'Blue Hero'): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 14);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeAvatar(raw: Partial<AvatarConfig> | undefined): AvatarConfig {
  const color =
    typeof raw?.color === 'string' && ALLOWED_COLORS.has(raw.color)
      ? raw.color
      : DEFAULT_AVATAR.color;
  const hat =
    typeof raw?.hat === 'string' && ALLOWED_HATS.has(raw.hat)
      ? raw.hat
      : DEFAULT_AVATAR.hat;
  const eyes =
    typeof raw?.eyes === 'string' && ALLOWED_EYES.has(raw.eyes)
      ? raw.eyes
      : DEFAULT_AVATAR.eyes;
  const mouth =
    typeof raw?.mouth === 'string' && ALLOWED_MOUTHS.has(raw.mouth)
      ? raw.mouth
      : DEFAULT_AVATAR.mouth;
  const gun =
    typeof raw?.gun === 'string' && ALLOWED_GUNS.has(raw.gun)
      ? raw.gun
      : DEFAULT_AVATAR.gun;
  return {
    color,
    hat: hat as AvatarConfig['hat'],
    eyes: eyes as AvatarConfig['eyes'],
    mouth: mouth as AvatarConfig['mouth'],
    gun: gun as AvatarConfig['gun'],
  };
}

export function getSpawnPos(slot: number): { x: number; y: number } {
  const offsets = [
    { x: MP_ARENA_WIDTH * 0.42, y: MP_ARENA_HEIGHT * 0.56 },
    { x: MP_ARENA_WIDTH * 0.58, y: MP_ARENA_HEIGHT * 0.56 },
    { x: MP_ARENA_WIDTH * 0.42, y: MP_ARENA_HEIGHT * 0.7 },
    { x: MP_ARENA_WIDTH * 0.58, y: MP_ARENA_HEIGHT * 0.7 },
  ];
  return offsets[slot % offsets.length];
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function subscribePublicRooms(
  onUpdate: (rooms: RoomSummary[]) => void
): () => void {
  const q = query(
    collection(db, 'rooms'),
    where('visibility', '==', 'public'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const list: RoomSummary[] = [];
      for (const docSnap of snap.docs) {
        const d = docSnap.data() as CloudRoomDoc;
        if (d.status === 'CLOSED') continue;
        const updatedMs = d.updatedAt?.toMillis?.() ?? nowMs;
        // Skip abandoned rooms older than 10 minutes
        if (nowMs - updatedMs > 10 * 60 * 1000) continue;
        list.push({
          code: d.code,
          hostName: d.hostName,
          playerCount: d.playerUids.length,
          maxPlayers: MP_MAX_PLAYERS,
          status: d.status === 'PLAYING' ? 'PLAYING' : d.status === 'GAME_OVER' ? 'GAME_OVER' : 'LOBBY',
        });
      }
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'rooms');
    }
  );
}

export function subscribeRoom(
  code: string,
  onRoom: (room: CloudRoomDoc | null) => void
): () => void {
  const path = `rooms/${code}`;
  return onSnapshot(
    doc(db, 'rooms', code),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as CloudRoomDoc);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeRoomPlayerDoc(
  code: string,
  uid: string,
  onPlayer: (player: CloudPlayerInputDoc | null) => void
): () => void {
  const path = `rooms/${code}/players/${uid}`;
  return onSnapshot(
    doc(db, 'rooms', code, 'players', uid),
    (snap) => {
      if (!snap.exists()) {
        onPlayer(null);
        return;
      }
      onPlayer(snap.data() as CloudPlayerInputDoc);
    },
    () => {
      // Player doc may be deleted cleanly when leaving
      onPlayer(null);
    }
  );
}

export async function createCloudRoom(
  uid: string,
  rawName: string,
  rawAvatar: AvatarConfig
): Promise<string> {
  const name = sanitizeName(rawName, 'Player 1');
  const avatar = sanitizeAvatar(rawAvatar);

  let chosenCode = makeRoomCode();
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = makeRoomCode();
    try {
      const existing = await getDoc(doc(db, 'rooms', candidate));
      if (!existing.exists()) {
        chosenCode = candidate;
        break;
      }
    } catch {
      // Ignore check error and try creating
      chosenCode = candidate;
      break;
    }
  }

  const pos = getSpawnPos(0);
  const initialPlayerState: MpPlayer = {
    id: uid,
    name,
    slot: 0,
    color: PLAYER_SLOT_COLORS[0],
    avatar,
    x: pos.x,
    y: pos.y,
    aimAngle: 0,
    hearts: 3,
    maxHearts: 3,
    invulnTimer: 0,
    gunRecoil: 0,
    muzzleFlashTimer: 0,
    walkPhase: 0,
    kills: 0,
    score: 0,
    alive: true,
  };

  const batch = writeBatch(db);
  const roomRef = doc(db, 'rooms', chosenCode);
  const playerRef = doc(db, 'rooms', chosenCode, 'players', uid);

  batch.set(roomRef, {
    code: chosenCode,
    hostUid: uid,
    hostName: name,
    visibility: 'public',
    status: 'LOBBY',
    playerUids: [uid],
    score: 0,
    bestScore: 0,
    kills: 0,
    elapsed: 0,
    enemies: [],
    telegraphs: [],
    bandages: [],
    bullets: [],
    playerStates: [initialPlayerState],
    events: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(playerRef, {
    uid,
    roomId: chosenCode,
    name,
    slot: 0,
    avatar,
    x: pos.x,
    y: pos.y,
    aimAngle: 0,
    shooting: false,
    walkPhase: 0,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return chosenCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${chosenCode}`);
  }
}

export async function joinCloudRoom(
  rawCode: string,
  uid: string,
  rawName: string,
  rawAvatar: AvatarConfig
): Promise<string> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (code.length < 4) {
    throw new Error('Enter a valid 4-character room code.');
  }

  const roomRef = doc(db, 'rooms', code);
  let snap;
  try {
    snap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${code}`);
  }

  if (!snap.exists()) {
    throw new Error(`Room "${code}" not found.`);
  }

  const room = snap.data() as CloudRoomDoc;
  if (room.status === 'CLOSED') {
    throw new Error(`Room "${code}" has closed.`);
  }

  const name = sanitizeName(rawName, `Player ${room.playerUids.length + 1}`);
  const avatar = sanitizeAvatar(rawAvatar);

  if (room.playerUids.includes(uid)) {
    const slot = Math.max(0, room.playerUids.indexOf(uid));
    const pos = getSpawnPos(slot);
    try {
      await updateDoc(doc(db, 'rooms', code, 'players', uid), {
        name,
        slot,
        avatar,
        x: pos.x,
        y: pos.y,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if subdoc missing
    }
    return code;
  }

  if (room.playerUids.length >= MP_MAX_PLAYERS) {
    throw new Error('Room is full (max 4 players).');
  }

  const slot = room.playerUids.length;
  const pos = getSpawnPos(slot);
  const batch = writeBatch(db);
  batch.update(roomRef, {
    playerUids: [...room.playerUids, uid],
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'rooms', code, 'players', uid), {
    uid,
    roomId: code,
    name,
    slot,
    avatar,
    x: pos.x,
    y: pos.y,
    aimAngle: 0,
    shooting: false,
    walkPhase: 0,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${code}`);
  }
}

export async function leaveCloudRoom(code: string, uid: string): Promise<void> {
  const roomRef = doc(db, 'rooms', code);
  const playerRef = doc(db, 'rooms', code, 'players', uid);

  let snap;
  try {
    snap = await getDoc(roomRef);
  } catch {
    return;
  }
  if (!snap.exists()) return;

  const room = snap.data() as CloudRoomDoc;
  if (!room.playerUids.includes(uid)) return;

  const remaining = room.playerUids.filter((id) => id !== uid);
  const batch = writeBatch(db);
  batch.delete(playerRef);

  if (remaining.length === 0) {
    if (room.hostUid === uid) {
      batch.delete(roomRef);
    }
  } else if (room.hostUid === uid) {
    const nextHostUid = remaining[0];
    const nextHostState = room.playerStates.find((p) => p.id === nextHostUid);
    batch.update(roomRef, {
      playerUids: remaining,
      hostUid: nextHostUid,
      hostName: sanitizeName(nextHostState?.name || 'Host', 'Host'),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(roomRef, {
      playerUids: remaining,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch {
    // Best-effort leave
  }
}

export async function updateMyCloudPlayer(
  code: string,
  uid: string,
  data: {
    name: string;
    slot: number;
    avatar: AvatarConfig;
    x: number;
    y: number;
    aimAngle: number;
    shooting: boolean;
    walkPhase: number;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'rooms', code, 'players', uid), {
      name: sanitizeName(data.name, `Player ${data.slot + 1}`),
      slot: Math.max(0, Math.min(3, data.slot)),
      avatar: sanitizeAvatar(data.avatar),
      x: r1(data.x),
      y: r1(data.y),
      aimAngle: Math.round(data.aimAngle * 100) / 100,
      shooting: Boolean(data.shooting),
      walkPhase: r1(data.walkPhase),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient errors if room was closed/left
  }
}

export async function syncHostLobbyState(
  code: string,
  room: CloudRoomDoc,
  playerDocs: Map<string, CloudPlayerInputDoc>
): Promise<void> {
  const nextPlayerStates: MpPlayer[] = room.playerUids.map((uid, idx) => {
    const sub = playerDocs.get(uid);
    const existing = room.playerStates.find((p) => p.id === uid);
    const pos = getSpawnPos(idx);
    return {
      id: uid,
      name: sub?.name ?? existing?.name ?? `Player ${idx + 1}`,
      slot: idx,
      color: PLAYER_SLOT_COLORS[idx % PLAYER_SLOT_COLORS.length],
      avatar: sanitizeAvatar(sub?.avatar ?? existing?.avatar),
      x: existing?.x ?? pos.x,
      y: existing?.y ?? pos.y,
      aimAngle: existing?.aimAngle ?? 0,
      hearts: existing?.hearts ?? 3,
      maxHearts: 3,
      invulnTimer: 0,
      gunRecoil: 0,
      muzzleFlashTimer: 0,
      walkPhase: 0,
      kills: existing?.kills ?? 0,
      score: existing?.score ?? 0,
      alive: true,
    };
  });

  try {
    await updateDoc(doc(db, 'rooms', code), {
      playerStates: nextPlayerStates,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient conflict
  }
}

export function cloudRoomToSnapshot(room: CloudRoomDoc): MpRoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostUid,
    status: room.status === 'CLOSED' ? 'GAME_OVER' : room.status,
    score: room.score,
    bestScore: room.bestScore,
    kills: room.kills,
    elapsed: room.elapsed,
    players: room.playerStates,
    enemies: room.enemies,
    telegraphs: room.telegraphs,
    bandages: room.bandages,
    bullets: room.bullets,
    events: room.events,
  };
}

// =========================================================================
// Host-Authoritative 60fps Match Simulation (synced to Firestore at ~9Hz)
// =========================================================================

interface SimEnemy extends MpEnemy {
  speed: number;
}

interface SimTelegraph extends MpTelegraph {
  width: number;
  speed: number;
  mood: RedMood;
}

interface SimBullet extends MpBullet {
  ownerId: string;
  vx: number;
  vy: number;
  life: number;
}

interface SimPlayerRuntime extends MpPlayer {
  shootCooldown: number;
  shooting: boolean;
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

export class HostCloudMatchSim {
  code: string;
  hostUid: string;
  status: 'PLAYING' | 'GAME_OVER' = 'PLAYING';
  score = 0;
  bestScore = 0;
  kills = 0;
  elapsed = 0;
  spawnTimer = 0.75;
  nextEntityId = 1;
  nextEventSeq = 1;

  players: SimPlayerRuntime[] = [];
  enemies: SimEnemy[] = [];
  telegraphs: SimTelegraph[] = [];
  bandages: MpBandage[] = [];
  bullets: SimBullet[] = [];
  events: MpGameEvent[] = [];

  constructor(
    code: string,
    hostUid: string,
    playerUids: string[],
    playerDocs: Map<string, CloudPlayerInputDoc>,
    prevBestScore: number,
    existingStates: MpPlayer[]
  ) {
    this.code = code;
    this.hostUid = hostUid;
    this.bestScore = prevBestScore;

    this.players = playerUids.map((uid, idx) => {
      const sub = playerDocs.get(uid);
      const prev = existingStates.find((p) => p.id === uid);
      const pos = getSpawnPos(idx);
      return {
        id: uid,
        name: sub?.name ?? prev?.name ?? `Player ${idx + 1}`,
        slot: idx,
        color: PLAYER_SLOT_COLORS[idx % PLAYER_SLOT_COLORS.length],
        avatar: sanitizeAvatar(sub?.avatar ?? prev?.avatar),
        x: pos.x,
        y: pos.y,
        aimAngle: 0,
        hearts: 3,
        maxHearts: 3,
        invulnTimer: 0,
        shootCooldown: 0.14,
        gunRecoil: 0,
        muzzleFlashTimer: 0,
        walkPhase: 0,
        kills: 0,
        score: 0,
        alive: true,
        shooting: false,
      };
    });

    const initialCount =
      this.players.length > 1 ? 3 + this.players.length * 2 : 3;
    for (let i = 0; i < initialCount; i++) {
      this.spawnEnemy(true);
    }
  }

  private pushEvent(ev: Omit<MpGameEvent, 'seq'>) {
    this.events.push({
      seq: this.nextEventSeq++,
      ...ev,
      x: r1(ev.x),
      y: r1(ev.y),
    });
    if (this.events.length > 25) {
      this.events.splice(0, this.events.length - 25);
    }
  }

  private spawnEnemy(immediate: boolean) {
    const padX = 40;
    const minY = MP_HORIZON_Y + 48;
    const maxY = MP_ARENA_HEIGHT - 40;

    let sx = MP_ARENA_WIDTH * 0.5;
    let sy = MP_ARENA_HEIGHT * 0.5;

    for (let attempt = 0; attempt < 12; attempt++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) {
        sx = padX + Math.random() * 40;
        sy = minY + Math.random() * (maxY - minY);
      } else if (side === 1) {
        sx = MP_ARENA_WIDTH - padX - Math.random() * 40;
        sy = minY + Math.random() * (maxY - minY);
      } else if (side === 2) {
        sx = padX + Math.random() * (MP_ARENA_WIDTH - padX * 2);
        sy = maxY - Math.random() * 26;
      } else {
        sx = padX + Math.random() * (MP_ARENA_WIDTH - padX * 2);
        sy = minY + Math.random() * 32;
      }

      const farFromAll = this.players.every(
        (p) => !p.alive || Math.hypot(sx - p.x, sy - p.y) > 200
      );
      if (farFromAll) break;
    }

    const difficulty = Math.min(1, this.elapsed / 75);
    const extraPlayers = Math.max(0, this.players.length - 1);
    const hardBonus = this.score >= 100 ? 1 + Math.min(1.2, (this.score - 100) / 150) : 0;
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
      0.48 - extraPlayers * 0.045 - (this.score >= 100 ? 0.12 : 0)
    );

    if (immediate) {
      this.enemies.push({
        id: this.nextEntityId++,
        x: r1(sx),
        y: r1(sy),
        width: w,
        height: h,
        speed: Math.round(speed),
        mood,
        wobblePhase: Math.random() * Math.PI * 2,
        spawnAnim: 0.25,
      });
    } else {
      this.telegraphs.push({
        id: this.nextEntityId++,
        x: r1(sx),
        y: r1(sy),
        timer: telegraphDur,
        duration: telegraphDur,
        width: w,
        height: h,
        speed: Math.round(speed),
        mood,
      });
    }
  }

  syncRoster(
    playerUids: string[],
    playerDocs: Map<string, CloudPlayerInputDoc>,
    localHostState?: {
      x: number;
      y: number;
      aimAngle: number;
      shooting: boolean;
      walkPhase: number;
      name: string;
      avatar: AvatarConfig;
    }
  ) {
    const nextPlayers: SimPlayerRuntime[] = [];
    playerUids.forEach((uid, idx) => {
      const existing = this.players.find((p) => p.id === uid);
      const sub = playerDocs.get(uid);
      if (existing) {
        existing.slot = idx;
        existing.color = PLAYER_SLOT_COLORS[idx % PLAYER_SLOT_COLORS.length];
        if (uid === this.hostUid && localHostState) {
          existing.name = sanitizeName(localHostState.name, `Player ${idx + 1}`);
          existing.avatar = sanitizeAvatar(localHostState.avatar);
          if (existing.alive) {
            existing.x = localHostState.x;
            existing.y = localHostState.y;
            existing.aimAngle = localHostState.aimAngle;
            existing.shooting = localHostState.shooting;
            existing.walkPhase = localHostState.walkPhase;
          }
        } else if (sub) {
          existing.name = sanitizeName(sub.name, `Player ${idx + 1}`);
          existing.avatar = sanitizeAvatar(sub.avatar);
          if (existing.alive) {
            existing.x = Math.max(39, Math.min(MP_ARENA_WIDTH - 39, sub.x));
            existing.y = Math.max(
              MP_HORIZON_Y + 28,
              Math.min(MP_ARENA_HEIGHT - 45, sub.y)
            );
            existing.aimAngle = sub.aimAngle;
            existing.shooting = sub.shooting;
            existing.walkPhase = sub.walkPhase;
          }
        }
        nextPlayers.push(existing);
      } else {
        const pos = getSpawnPos(idx);
        nextPlayers.push({
          id: uid,
          name: sanitizeName(sub?.name || `Player ${idx + 1}`, `Player ${idx + 1}`),
          slot: idx,
          color: PLAYER_SLOT_COLORS[idx % PLAYER_SLOT_COLORS.length],
          avatar: sanitizeAvatar(sub?.avatar),
          x: sub?.x ?? pos.x,
          y: sub?.y ?? pos.y,
          aimAngle: sub?.aimAngle ?? 0,
          hearts: 3,
          maxHearts: 3,
          invulnTimer: 1.0,
          shootCooldown: 0.14,
          gunRecoil: 0,
          muzzleFlashTimer: 0,
          walkPhase: sub?.walkPhase ?? 0,
          kills: 0,
          score: 0,
          alive: this.status !== 'GAME_OVER',
          shooting: Boolean(sub?.shooting),
        });
      }
    });
    this.players = nextPlayers;
  }

  step(dt: number): boolean {
    if (this.status !== 'PLAYING') return false;

    this.elapsed += dt;
    let statusChanged = false;

    for (const p of this.players) {
      p.gunRecoil = Math.max(0, p.gunRecoil - dt * 48);
      p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.shootCooldown = Math.max(0, p.shootCooldown - dt);

      if (!p.alive) continue;

      if (p.shooting && p.shootCooldown <= 0) {
        const barrelLen = 46 * 0.42 + 24;
        const bx = p.x + Math.cos(p.aimAngle) * barrelLen;
        const by = p.y + 4 + Math.sin(p.aimAngle) * barrelLen;
        const bulletSpeed = 780;

        this.bullets.push({
          id: this.nextEntityId++,
          ownerId: p.id,
          x: r1(bx),
          y: r1(by),
          prevX: r1(bx - Math.cos(p.aimAngle) * 14),
          prevY: r1(by - Math.sin(p.aimAngle) * 14),
          vx: Math.round(Math.cos(p.aimAngle) * bulletSpeed),
          vy: Math.round(Math.sin(p.aimAngle) * bulletSpeed),
          radius: 6.5,
          life: 1.8,
        });

        p.shootCooldown = 0.17;
        p.gunRecoil = 7;
        p.muzzleFlashTimer = 0.065;
        this.pushEvent({ type: 'shoot', x: bx, y: by, playerId: p.id });
      }
    }

    // Spawn waves (scales with 100+ points and player count)
    const difficulty = Math.min(1, this.elapsed / 75);
    const extraPlayers = Math.max(0, this.players.length - 1);
    const hardBonus = this.score >= 100 ? 1 + Math.min(1.2, (this.score - 100) / 150) : 0;
    const playerScale = 1 + extraPlayers * 0.65;
    const maxClones = Math.min(
      85,
      Math.round((9 + difficulty * 18 + hardBonus * 10) * playerScale)
    );
    const squadPace = 1 + extraPlayers * 0.55;
    const scorePace =
      this.score >= 100
        ? Math.max(0.48, 0.68 - Math.min(0.2, (this.score - 100) * 0.0012))
        : 1;
    const spawnInterval = Math.max(
      0.16,
      ((1.45 - difficulty * 1.0) / squadPace) * scorePace
    );

    this.spawnTimer -= dt;
    const activeCount = this.enemies.length + this.telegraphs.length;
    if (this.spawnTimer <= 0 && activeCount < maxClones) {
      const batchCount =
        1 +
        (extraPlayers >= 1 ? 1 : 0) +
        (extraPlayers >= 3 ? 1 : 0) +
        (this.score >= 100 ? 1 : 0);
      const toSpawn = Math.min(batchCount, maxClones - activeCount);
      for (let s = 0; s < toSpawn; s++) {
        this.spawnEnemy(false);
      }
      this.spawnTimer = spawnInterval;
    }

    // Update telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.timer -= dt;
      if (t.timer <= 0) {
        this.enemies.push({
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
        this.telegraphs.splice(i, 1);
      }
    }

    // Update bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;

      if (
        b.life <= 0 ||
        b.x < -40 ||
        b.x > MP_ARENA_WIDTH + 40 ||
        b.y < MP_HORIZON_Y - 25 ||
        b.y > MP_ARENA_HEIGHT + 40
      ) {
        this.bullets.splice(i, 1);
        continue;
      }

      let hitIdx = -1;
      for (let j = this.enemies.length - 1; j >= 0; j--) {
        const e = this.enemies[j];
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
        const victim = this.enemies[hitIdx];
        this.enemies.splice(hitIdx, 1);
        this.bullets.splice(i, 1);

        const prevScore = this.score;
        const prevTier = Math.floor(prevScore / 50);
        this.score += 1;
        this.kills += 1;
        const shooter = this.players.find((pl) => pl.id === b.ownerId);
        if (shooter) {
          shooter.kills += 1;
          shooter.score += 1;
        }
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
        }
        if (Math.floor(this.score / 50) > prevTier) {
          this.pushEvent({
            type: 'milestone',
            x: MP_ARENA_WIDTH * 0.5,
            y: MP_HORIZON_Y + 34,
          });
        }
        if (prevScore < 100 && this.score >= 100) {
          this.pushEvent({
            type: 'hardmode',
            x: MP_ARENA_WIDTH * 0.5,
            y: MP_HORIZON_Y + 72,
          });
        }
        this.pushEvent({ type: 'hit', x: victim.x, y: victim.y });
      }
    }

    // Update enemies
    const alivePlayers = this.players.filter((p) => p.alive);
    const chaseSpeedMult =
      (1 + extraPlayers * 0.14) *
      (this.score >= 100 ? 1.18 + Math.min(0.24, (this.score - 100) * 0.0015) : 1);

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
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

      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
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
      e.x += (steerX / steerLen) * e.speed * chaseSpeedMult * dt;
      e.y += (steerY / steerLen) * e.speed * chaseSpeedMult * dt;

      e.x = Math.max(e.width / 2 + 8, Math.min(MP_ARENA_WIDTH - e.width / 2 - 8, e.x));
      e.y = Math.max(
        MP_HORIZON_Y + e.height * 0.42,
        Math.min(MP_ARENA_HEIGHT - e.height / 2 - 8, e.y)
      );

      for (const p of alivePlayers) {
        if (
          p.invulnTimer <= 0 &&
          rectsOverlap(p.x, p.y, 46 * 0.84, 62 * 0.84, e.x, e.y, e.width * 0.86, e.height * 0.86)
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

          this.pushEvent({ type: 'hurt', x: p.x, y: p.y, playerId: p.id });

          if (prevHearts > 1 && p.hearts === 1 && this.bandages.length < 2) {
            const angle = Math.random() * Math.PI * 2;
            const dropDist = 115 + Math.random() * 55;
            const bx = Math.max(56, Math.min(MP_ARENA_WIDTH - 56, p.x + Math.cos(angle) * dropDist));
            const by = Math.max(
              MP_HORIZON_Y + 52,
              Math.min(MP_ARENA_HEIGHT - 52, p.y + Math.sin(angle) * dropDist)
            );
            this.bandages.push({
              id: this.nextEntityId++,
              x: r1(bx),
              y: r1(by),
              width: 38,
              height: 20,
              bobPhase: 0,
              spawnAnim: 0.2,
            });
            this.pushEvent({ type: 'bandage', x: bx, y: by });
          }
          break;
        }
      }
    }

    // Update bandages
    for (let i = this.bandages.length - 1; i >= 0; i--) {
      const band = this.bandages[i];
      band.bobPhase += dt * 4.5;
      band.spawnAnim = Math.min(1, band.spawnAnim + dt * 6);

      for (const p of this.players) {
        if (
          p.alive &&
          p.hearts === 1 &&
          rectsOverlap(p.x, p.y, 46 + 6, 62 + 6, band.x, band.y, band.width, band.height)
        ) {
          p.hearts = Math.min(p.maxHearts, p.hearts + 1);
          this.bandages.splice(i, 1);
          this.pushEvent({ type: 'heal', x: p.x, y: p.y, playerId: p.id });
          break;
        }
      }
    }

    // Check game over
    if (this.players.length > 0 && this.players.every((p) => !p.alive)) {
      this.status = 'GAME_OVER';
      this.pushEvent({ type: 'gameover', x: MP_ARENA_WIDTH / 2, y: MP_ARENA_HEIGHT / 2 });
      statusChanged = true;
    }

    return statusChanged;
  }

  toSnapshot(): MpRoomSnapshot {
    return {
      code: this.code,
      hostId: this.hostUid,
      status: this.status,
      score: this.score,
      bestScore: this.bestScore,
      kills: this.kills,
      elapsed: r1(this.elapsed),
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        slot: p.slot,
        color: p.color,
        avatar: p.avatar,
        x: r1(p.x),
        y: r1(p.y),
        aimAngle: Math.round(p.aimAngle * 100) / 100,
        hearts: p.hearts,
        maxHearts: p.maxHearts,
        invulnTimer: r1(p.invulnTimer),
        gunRecoil: r1(p.gunRecoil),
        muzzleFlashTimer: Math.round(p.muzzleFlashTimer * 1000) / 1000,
        walkPhase: r1(p.walkPhase),
        kills: p.kills,
        score: p.score,
        alive: p.alive,
      })),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        x: r1(e.x),
        y: r1(e.y),
        width: e.width,
        height: e.height,
        mood: e.mood,
        wobblePhase: r1(e.wobblePhase),
        spawnAnim: r1(e.spawnAnim),
      })),
      telegraphs: this.telegraphs.map((t) => ({
        id: t.id,
        x: r1(t.x),
        y: r1(t.y),
        timer: r1(t.timer),
        duration: r1(t.duration),
        height: t.height,
      })),
      bandages: this.bandages.map((b) => ({
        id: b.id,
        x: r1(b.x),
        y: r1(b.y),
        width: b.width,
        height: b.height,
        bobPhase: r1(b.bobPhase),
        spawnAnim: r1(b.spawnAnim),
      })),
      bullets: this.bullets.map((b) => ({
        id: b.id,
        x: r1(b.x),
        y: r1(b.y),
        prevX: r1(b.prevX),
        prevY: r1(b.prevY),
        radius: b.radius,
      })),
      events: this.events,
    };
  }

  async flushToFirestore(): Promise<void> {
    const snap = this.toSnapshot();
    try {
      await updateDoc(doc(db, 'rooms', this.code), {
        status: snap.status,
        score: snap.score,
        bestScore: snap.bestScore,
        kills: snap.kills,
        elapsed: snap.elapsed,
        playerStates: snap.players,
        enemies: snap.enemies,
        telegraphs: snap.telegraphs,
        bandages: snap.bandages,
        bullets: snap.bullets,
        events: snap.events,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore transient network error; next tick will sync
    }
  }
}
