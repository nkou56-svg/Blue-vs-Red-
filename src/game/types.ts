export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type RedMood = 'angry' | 'mischievous' | 'fierce' | 'shocked';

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
