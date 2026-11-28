import { AvatarConfig, RedMood } from './types';

export const MP_ARENA_WIDTH = 1280;
export const MP_ARENA_HEIGHT = 720;
export const MP_HORIZON_Y = 152;
export const MP_MAX_PLAYERS = 4;

export const PLAYER_SLOT_COLORS = [
  '#1E6FF5', // Slot 0: Classic Blue
  '#0EA5E9', // Slot 1: Sky Blue
  '#6366F1', // Slot 2: Indigo Blue
  '#14B8A6', // Slot 3: Teal Blue
] as const;

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
}

export interface MpPlayer {
  id: string;
  name: string;
  slot: number;
  color: string;
  avatar?: AvatarConfig;
  x: number;
  y: number;
  aimAngle: number;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  gunRecoil: number;
  muzzleFlashTimer: number;
  walkPhase: number;
  kills: number;
  score: number;
  alive: boolean;
}

export interface MpEnemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  mood: RedMood;
  wobblePhase: number;
  spawnAnim: number;
}

export interface MpTelegraph {
  id: number;
  x: number;
  y: number;
  timer: number;
  duration: number;
  height: number;
}

export interface MpBandage {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
  spawnAnim: number;
}

export interface MpBullet {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  radius: number;
}

export interface MpGameEvent {
  seq?: number;
  type: 'shoot' | 'hit' | 'hurt' | 'heal' | 'bandage' | 'gameover' | 'milestone' | 'hardmode';
  x: number;
  y: number;
  playerId?: string;
}

export interface MpRoomSnapshot {
  code: string;
  hostId: string;
  status: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  score: number;
  bestScore: number;
  kills: number;
  elapsed: number;
  players: MpPlayer[];
  enemies: MpEnemy[];
  telegraphs: MpTelegraph[];
  bandages: MpBandage[];
  bullets: MpBullet[];
  events: MpGameEvent[];
}

export interface MpInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  shoot: boolean;
  aimAngle: number;
}
