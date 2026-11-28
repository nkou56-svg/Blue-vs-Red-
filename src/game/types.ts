export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type RedMood = 'angry' | 'mischievous' | 'fierce' | 'shocked';

export type AvatarHat = 'none' | 'cowboy' | 'crown' | 'bandana' | 'spikes' | 'headphones';
export type AvatarEyes = 'oval' | 'cool' | 'happy' | 'fierce' | 'stars';
export type AvatarMouth = 'smile' | 'grin' | 'smirk' | 'open' | 'mustache';
export type AvatarGun = 'classic' | 'gold' | 'crimson' | 'cyber';

export interface AvatarConfig {
  color: string;
  hat: AvatarHat;
  eyes: AvatarEyes;
  mouth: AvatarMouth;
  gun: AvatarGun;
}

export const AVATAR_COLORS = [
  { name: 'Classic Blue', value: '#1E6FF5' },
  { name: 'Sky Blue', value: '#0EA5E9' },
  { name: 'Indigo', value: '#6366F1' },
  { name: 'Teal', value: '#14B8A6' },
  { name: 'Violet', value: '#8B5CF6' },
  { name: 'Emerald', value: '#10B981' },
  { name: 'Gold', value: '#F59E0B' },
  { name: 'Berry', value: '#EC4899' },
] as const;

export const DEFAULT_AVATAR: AvatarConfig = {
  color: '#1E6FF5',
  hat: 'none',
  eyes: 'oval',
  mouth: 'smile',
  gun: 'classic',
};

export interface Player {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  aimAngle: number;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  shootCooldown: number;
  gunRecoil: number;
  muzzleFlashTimer: number;
  squashX: number;
  squashY: number;
  walkPhase: number;
  blinkTimer: number;
  isBlinking: boolean;
}

export interface Enemy {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  speed: number;
  mood: RedMood;
  wobblePhase: number;
  spawnAnim: number; // 0 -> 1 pop-in
  hitFlash: number;
}

export interface SpawnTelegraph {
  id: number;
  x: number;
  y: number;
  timer: number;
  duration: number;
  width: number;
  height: number;
  speed: number;
  mood: RedMood;
}

export interface Bandage {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  bobPhase: number;
  spawnAnim: number;
}

export interface Bullet {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  rotSpeed: number;
  shape: 'rect' | 'circle' | 'star';
  outlined: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface DesertRock {
  xFrac: number;
  yFrac: number;
  scale: number;
  variant: 0 | 1 | 2;
}

export interface DesertPebble {
  xFrac: number;
  yFrac: number;
  rx: number;
  ry: number;
  color: string;
}

export interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

export interface HudSnapshot {
  hearts: number;
  maxHearts: number;
  score: number;
  bestScore: number;
  kills: number;
  elapsedSeconds: number;
  isInvulnerable: boolean;
}
