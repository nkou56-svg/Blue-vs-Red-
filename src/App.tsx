import { useCallback, useEffect, useRef, useState } from 'react';
import { GameOverScreen } from './components/GameOverScreen';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import {
  createDesertDecor,
  drawBandage,
  drawBullet,
  drawDesertBackground,
  drawEnemy,
  drawFloatingTexts,
  drawParticles,
  drawPlayer,
  drawReticle,
  drawSpawnTelegraph,
  getHorizonY,
} from './game/renderer';
import { sound } from './game/sound';
import {
  Bandage,
  Bullet,
  Enemy,
  FloatingText,
  GameState,
  HudSnapshot,
  Particle,
  Player,
  RedMood,
  SpawnTelegraph,
} from './game/types';

const BEST_SCORE_KEY = 'blue_vs_red_best_score';
const MOODS: RedMood[] = ['angry', 'mischievous', 'fierce', 'shocked'];

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {
    // Ignore storage errors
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [muted, setMuted] = useState<boolean>(false);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hearts: 3,
    maxHearts: 3,
    score: 0,
    bestScore: loadBestScore(),
    kills: 0,
    elapsedSeconds: 0,
    isInvulnerable: false,
  }));

  // Mutable simulation state stored in refs so 60fps loop never triggers React re-renders
  const stateRef = useRef<GameState>('TITLE_MENU');
  const sizeRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  });
  const decorRef = useRef(createDesertDecor());
  const keysRef = useRef<Set<string>>(new Set());
  const mouseRef = useRef<{ x: number; y: number; down: boolean; hasMoved: boolean }>({
    x: sizeRef.current.width * 0.65,
    y: sizeRef.current.height * 0.55,
    down: false,
    hasMoved: false,
  });

  const simRef = useRef<{
    player: Player;
    enemies: Enemy[];
    telegraphs: SpawnTelegraph[];
    bandages: Bandage[];
    bullets: Bullet[];
    particles: Particle[];
    texts: FloatingText[];
    score: number;
    bestScore: number;
    kills: number;
    elapsed: number;
    spawnTimer: number;
    nextEntityId: number;
    hitstopTimer: number;
    shakeIntensity: number;
    hurtFlashAlpha: number;
    lastHudSecond: number;
  }>({
    player: {
      x: sizeRef.current.width * 0.5,
      y: sizeRef.current.height * 0.6,
      width: 46,
      height: 62,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      hearts: 3,
      maxHearts: 3,
      invulnTimer: 0,
      shootCooldown: 0,
      gunRecoil: 0,
      muzzleFlashTimer: 0,
      squashX: 1,
      squashY: 1,
      walkPhase: 0,
      blinkTimer: 2.5,
      isBlinking: false,
    },
    enemies: [],
    telegraphs: [],
    bandages: [],
    bullets: [],
    particles: [],
    texts: [],
    score: 0,
    bestScore: loadBestScore(),
    kills: 0,
    elapsed: 0,
    spawnTimer: 0.6,
    nextEntityId: 1,
    hitstopTimer: 0,
    shakeIntensity: 0,
    hurtFlashAlpha: 0,
    lastHudSecond: -1,
  });

  const syncHud = useCallback(() => {
    const sim = simRef.current;
    setHud({
      hearts: sim.player.hearts,
      maxHearts: sim.player.maxHearts,
      score: sim.score,
      bestScore: sim.bestScore,
      kills: sim.kills,
      elapsedSeconds: sim.elapsed,
      isInvulnerable: sim.player.invulnTimer > 0,
    });
  }, []);

  const spawnTelegraphNearEdge = useCallback((immediate = false) => {
    const sim = simRef.current;
    const { width, height } = sizeRef.current;
    const horizonY = getHorizonY(height);
    const padX = 36;
    const minY = horizonY + 46;
    const maxY = height - 38;

    let sx = width * 0.5;
    let sy = height * 0.5;

    for (let attempt = 0; attempt < 10; attempt++) {
      const side = Math.floor(Math.random() * 4);
      if (side === 0) {
        // Left edge
        sx = padX + Math.random() * 40;
        sy = minY + Math.random() * Math.max(40, maxY - minY);
      } else if (side === 1) {
        // Right edge
        sx = width - padX - Math.random() * 40;
        sy = minY + Math.random() * Math.max(40, maxY - minY);
      } else if (side === 2) {
        // Bottom edge
        sx = padX + Math.random() * Math.max(80, width - padX * 2);
        sy = maxY - Math.random() * 26;
      } else {
        // Top desert rim below horizon
        sx = padX + Math.random() * Math.max(80, width - padX * 2);
        sy = minY + Math.random() * 32;
      }

      const dx = sx - sim.player.x;
      const dy = sy - sim.player.y;
      if (Math.hypot(dx, dy) > 210) break;
    }

    const difficulty = Math.min(1, sim.elapsed / 80);
    const sizeScale = 0.92 + Math.random() * 0.2;
    const speed = 110 + difficulty * 65 + Math.random() * 35;
    const mood = MOODS[Math.floor(Math.random() * MOODS.length)];
    const w = Math.round(38 * sizeScale);
    const h = Math.round(52 * sizeScale);

    if (immediate) {
      sim.enemies.push({
        id: sim.nextEntityId++,
        x: sx,
        y: sy,
        width: w,
        height: h,
        vx: 0,
        vy: 0,
        speed,
        mood,
        wobblePhase: Math.random() * Math.PI * 2,
        spawnAnim: 0.2,
        hitFlash: 0,
      });
    } else {
      sim.telegraphs.push({
        id: sim.nextEntityId++,
        x: sx,
        y: sy,
        timer: 0.48,
        duration: 0.48,
        width: w,
        height: h,
        speed,
        mood,
      });
    }
  }, []);

  const resetAndStartGame = useCallback(() => {
    const { width, height } = sizeRef.current;
    const horizonY = getHorizonY(height);
    const startX = width * 0.5;
    const startY = horizonY + (height - horizonY) * 0.55;

    const sim = simRef.current;
    sim.player = {
      x: startX,
      y: startY,
      width: 46,
      height: 62,
      vx: 0,
      vy: 0,
      aimAngle: mouseRef.current.hasMoved
        ? Math.atan2(mouseRef.current.y - startY, mouseRef.current.x - startX)
        : 0,
      hearts: 3,
      maxHearts: 3,
      invulnTimer: 0,
      shootCooldown: 0.14,
      gunRecoil: 0,
      muzzleFlashTimer: 0,
      squashX: 1,
      squashY: 1,
      walkPhase: 0,
      blinkTimer: 2.2,
      isBlinking: false,
    };

    sim.enemies = [];
    sim.telegraphs = [];
    sim.bandages = [];
    sim.bullets = [];
    sim.particles = [];
    sim.texts = [];
    sim.score = 0;
    sim.kills = 0;
    sim.elapsed = 0;
    sim.spawnTimer = 0.85;
    sim.hitstopTimer = 0;
    sim.shakeIntensity = 0;
    sim.hurtFlashAlpha = 0;
    sim.lastHudSecond = 0;

    // Spawn a fresh initial set of red clones
    for (let i = 0; i < 3; i++) {
      spawnTelegraphNearEdge(true);
    }

    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
    syncHud();
    sound.playStart();
  }, [spawnTelegraphNearEdge, syncHud]);

  const handlePause = useCallback(() => {
    if (stateRef.current === 'PLAYING') {
      keysRef.current.clear();
      mouseRef.current.down = false;
      stateRef.current = 'PAUSED';
      setGameState('PAUSED');
    } else if (stateRef.current === 'PAUSED') {
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  }, []);

  // Seed decorative preview enemies for the Title Screen
  useEffect(() => {
    const sim = simRef.current;
    const { width, height } = sizeRef.current;
    const horizonY = getHorizonY(height);
    sim.player.x = width * 0.5;
    sim.player.y = horizonY + (height - horizonY) * 0.56;
    if (sim.enemies.length === 0) {
      sim.enemies = [
        {
          id: sim.nextEntityId++,
          x: width * 0.22,
          y: horizonY + (height - horizonY) * 0.45,
          width: 40,
          height: 54,
          vx: 0,
          vy: 0,
          speed: 0,
          mood: 'angry',
          wobblePhase: 0.4,
          spawnAnim: 1,
          hitFlash: 0,
        },
        {
          id: sim.nextEntityId++,
          x: width * 0.78,
          y: horizonY + (height - horizonY) * 0.52,
          width: 38,
          height: 52,
          vx: 0,
          vy: 0,
          speed: 0,
          mood: 'mischievous',
          wobblePhase: 2.1,
          spawnAnim: 1,
          hitFlash: 0,
        },
      ];
    }
  }, []);

  // Input listeners (keyboard, mouse, resize, window blur)
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      sizeRef.current = { width: w, height: h };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      // Keep player inside new bounds
      const horizonY = getHorizonY(h);
      const p = simRef.current.player;
      p.x = Math.max(p.width / 2 + 12, Math.min(w - p.width / 2 - 12, p.x));
      p.y = Math.max(horizonY + p.height * 0.45, Math.min(h - p.height / 2 - 12, p.y));
    };

    handleResize();

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (stateRef.current === 'PLAYING' || stateRef.current === 'PAUSED') {
          handlePause();
          return;
        }
      }

      if (stateRef.current === 'TITLE_MENU' && (code === 'Enter' || code === 'Space')) {
        resetAndStartGame();
        return;
      }

      if (stateRef.current === 'GAME_OVER' && code === 'Enter') {
        resetAndStartGame();
        return;
      }

      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      mouseRef.current.down = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.hasMoved = true;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      // Ignore clicks on UI buttons
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button')) return;

      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.hasMoved = true;
      mouseRef.current.down = true;
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        mouseRef.current.down = false;
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [handlePause, resetAndStartGame]);

  // Isolated 60fps requestAnimationFrame Simulation + Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (
      x: number,
      y: number,
      colors: string[],
      count: number,
      speedMin: number,
      speedMax: number,
      outlined = true
    ) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          size: 6 + Math.random() * 7,
          color: colors[i % colors.length],
          alpha: 1,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.55,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 12,
          shape: i % 3 === 0 ? 'circle' : 'rect',
          outlined,
        });
      }
    };

    const fireBullet = () => {
      const sim = simRef.current;
      const p = sim.player;
      const angle = p.aimAngle;
      const barrelLen = p.width * 0.42 + 24;
      const bx = p.x + Math.cos(angle) * barrelLen;
      const by = p.y + 4 + Math.sin(angle) * barrelLen;
      const speed = 780;

      sim.bullets.push({
        x: bx,
        y: by,
        prevX: bx - Math.cos(angle) * 14,
        prevY: by - Math.sin(angle) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6.5,
        life: 1.8,
      });

      p.shootCooldown = 0.17;
      p.gunRecoil = 7;
      p.muzzleFlashTimer = 0.065;
      p.squashX = 0.92;
      p.squashY = 1.08;
      sim.shakeIntensity = Math.max(sim.shakeIntensity, 2.2);

      // Tiny muzzle spark particles
      for (let i = 0; i < 3; i++) {
        const spread = angle + (Math.random() - 0.5) * 0.6;
        const spd = 110 + Math.random() * 120;
        sim.particles.push({
          x: bx,
          y: by,
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd,
          size: 5,
          color: i === 0 ? '#FFE44D' : '#FF922B',
          alpha: 1,
          life: 0.16,
          maxLife: 0.16,
          rotation: 0,
          rotSpeed: 0,
          shape: 'circle',
          outlined: false,
        });
      }

      sound.playShoot();
    };

    const step = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      const sim = simRef.current;
      const { width, height } = sizeRef.current;
      const horizonY = getHorizonY(height);
      const currentState = stateRef.current;

      // Drift clouds subtly in all states except PAUSED
      if (currentState !== 'PAUSED') {
        for (const cloud of decorRef.current.clouds) {
          cloud.x += cloud.speed * dt;
          if (cloud.x > 1.12) cloud.x = -0.12;
        }
      }

      // Title menu gentle idle animation
      if (currentState === 'TITLE_MENU') {
        const p = sim.player;
        p.x = width * 0.5;
        p.y = horizonY + (height - horizonY) * 0.56;
        p.aimAngle = Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x);
        p.walkPhase += dt * 3;
        p.blinkTimer -= dt;
        if (p.blinkTimer <= 0) {
          p.isBlinking = !p.isBlinking;
          p.blinkTimer = p.isBlinking ? 0.11 : 2.2 + Math.random() * 2;
        }
        for (const enemy of sim.enemies) {
          enemy.wobblePhase += dt * 5;
        }
      }

      // Active gameplay simulation
      if (currentState === 'PLAYING') {
        // Hitstop pause for punchy impacts
        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        } else {
          sim.elapsed += dt;
          const p = sim.player;
          const keys = keysRef.current;

          // Update aim angle toward mouse pointer
          if (mouseRef.current.hasMoved) {
            p.aimAngle = Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x);
          }

          // WASD + Arrow keys movement
          let moveX = 0;
          let moveY = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;

          if (moveX !== 0 && moveY !== 0) {
            const inv = 1 / Math.SQRT2;
            moveX *= inv;
            moveY *= inv;
          }

          const playerSpeed = 315;
          p.vx = moveX * playerSpeed;
          p.vy = moveY * playerSpeed;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Clamp player inside sandy desert arena
          const minX = p.width / 2 + 16;
          const maxX = width - p.width / 2 - 16;
          const minY = horizonY + p.height * 0.45;
          const maxY = height - p.height / 2 - 14;
          p.x = Math.max(minX, Math.min(maxX, p.x));
          p.y = Math.max(minY, Math.min(maxY, p.y));

          if (moveX !== 0 || moveY !== 0) {
            p.walkPhase += dt * 15;
            if (Math.random() < dt * 10) {
              sim.particles.push({
                x: p.x + (Math.random() - 0.5) * 18,
                y: p.y + p.height / 2,
                vx: -p.vx * 0.15 + (Math.random() - 0.5) * 20,
                vy: -10 - Math.random() * 15,
                size: 5 + Math.random() * 4,
                color: '#C78238',
                alpha: 0.55,
                life: 0.25,
                maxLife: 0.25,
                rotation: 0,
                rotSpeed: 0,
                shape: 'circle',
                outlined: false,
              });
            }
          } else {
            p.walkPhase = 0;
          }

          // Recover squash-and-stretch & gun recoil
          p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
          p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);
          p.gunRecoil = Math.max(0, p.gunRecoil - dt * 48);
          p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
          p.invulnTimer = Math.max(0, p.invulnTimer - dt);
          p.shootCooldown = Math.max(0, p.shootCooldown - dt);

          // Blink animation
          p.blinkTimer -= dt;
          if (p.blinkTimer <= 0) {
            p.isBlinking = !p.isBlinking;
            p.blinkTimer = p.isBlinking ? 0.1 : 2.2 + Math.random() * 2.5;
          }

          // Shooting via Mouse Click or Spacebar
          if ((mouseRef.current.down || keys.has('Space')) && p.shootCooldown <= 0) {
            fireBullet();
          }

          // Spawn telegraphs & red clones
          const difficulty = Math.min(1, sim.elapsed / 75);
          const maxClones = Math.round(9 + difficulty * 18);
          const spawnInterval = Math.max(0.42, 1.45 - difficulty * 1.0);

          sim.spawnTimer -= dt;
          if (
            sim.spawnTimer <= 0 &&
            sim.enemies.length + sim.telegraphs.length < maxClones
          ) {
            spawnTelegraphNearEdge(false);
            sim.spawnTimer = spawnInterval;
          }

          // Update telegraphs -> materialize red clone
          for (let i = sim.telegraphs.length - 1; i >= 0; i--) {
            const t = sim.telegraphs[i];
            t.timer -= dt;
            if (t.timer <= 0) {
              sim.enemies.push({
                id: t.id,
                x: t.x,
                y: t.y,
                width: t.width,
                height: t.height,
                vx: 0,
                vy: 0,
                speed: t.speed,
                mood: t.mood,
                wobblePhase: Math.random() * Math.PI * 2,
                spawnAnim: 0.2,
                hitFlash: 0,
              });
              spawnBurst(t.x, t.y + 12, ['#D48F44', '#C4762C'], 5, 35, 85, false);
              sim.telegraphs.splice(i, 1);
            }
          }

          // Update bullets
          for (let i = sim.bullets.length - 1; i >= 0; i--) {
            const b = sim.bullets[i];
            b.prevX = b.x;
            b.prevY = b.y;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;

            if (
              b.life <= 0 ||
              b.x < -40 ||
              b.x > width + 40 ||
              b.y < horizonY - 25 ||
              b.y > height + 40
            ) {
              sim.bullets.splice(i, 1);
              continue;
            }

            // Bullet vs Red Clone collision
            let hitIndex = -1;
            for (let j = sim.enemies.length - 1; j >= 0; j--) {
              const e = sim.enemies[j];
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
                hitIndex = j;
                break;
              }
            }

            if (hitIndex !== -1) {
              const victim = sim.enemies[hitIndex];
              sim.enemies.splice(hitIndex, 1);
              sim.bullets.splice(i, 1);

              // Impact star + red cartoon chunks
              sim.particles.push({
                x: victim.x,
                y: victim.y,
                vx: 0,
                vy: 0,
                size: 18,
                color: '#FFE44D',
                alpha: 1,
                life: 0.16,
                maxLife: 0.16,
                rotation: Math.random() * Math.PI,
                rotSpeed: 4,
                shape: 'star',
                outlined: true,
              });
              spawnBurst(
                victim.x,
                victim.y,
                ['#E22B2B', '#FF5252', '#B31818', '#FFE44D'],
                11,
                90,
                250,
                true
              );

              const prevScoreTier = Math.floor(sim.score / 50);
              sim.score += 1;
              sim.kills += 1;
              const nextScoreTier = Math.floor(sim.score / 50);
              if (nextScoreTier > prevScoreTier) {
                sim.texts.push({
                  x: width * 0.5,
                  y: horizonY + 34,
                  vy: -18,
                  text: 'NEW BACKGROUND!',
                  color: '#FFFFFF',
                  life: 1.4,
                  maxLife: 1.4,
                });
              }
              if (sim.score > sim.bestScore) {
                sim.bestScore = sim.score;
                saveBestScore(sim.bestScore);
              }

              sim.texts.push({
                x: victim.x,
                y: victim.y - 16,
                vy: -55,
                text: '+1',
                color: '#FFE44D',
                life: 0.65,
                maxLife: 0.65,
              });

              sim.shakeIntensity = Math.max(sim.shakeIntensity, 3.5);
              sound.playHit();
              syncHud();
            }
          }

          // Update Red Clones (chase Blue + soft separation)
          for (let i = 0; i < sim.enemies.length; i++) {
            const e = sim.enemies[i];
            e.spawnAnim = Math.min(1, e.spawnAnim + dt * 5.5);
            e.wobblePhase += dt * 11;
            e.hitFlash = Math.max(0, e.hitFlash - dt);

            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const dist = Math.hypot(dx, dy) || 1;
            let steerX = dx / dist;
            let steerY = dy / dist;

            // Separation from sibling clones
            for (let j = 0; j < sim.enemies.length; j++) {
              if (i === j) continue;
              const other = sim.enemies[j];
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
            e.vx = (steerX / steerLen) * e.speed;
            e.vy = (steerY / steerLen) * e.speed;
            e.x += e.vx * dt;
            e.y += e.vy * dt;

            // Keep inside sandy desert bounds
            e.x = Math.max(e.width / 2 + 8, Math.min(width - e.width / 2 - 8, e.x));
            e.y = Math.max(
              horizonY + e.height * 0.42,
              Math.min(height - e.height / 2 - 8, e.y)
            );

            // Enemy touches Blue Player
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
              p.squashX = 1.24;
              p.squashY = 0.78;
              sim.hurtFlashAlpha = 0.42;
              sim.shakeIntensity = 11;
              sim.hitstopTimer = 0.045;

              // Knock enemy back so player doesn't stay trapped inside it
              const kx = (e.x - p.x) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
              const ky = (e.y - p.y) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
              e.x += kx * 44;
              e.y += ky * 44;

              spawnBurst(p.x, p.y, ['#1E6FF5', '#8BD3FF', '#FFFFFF'], 10, 80, 220, true);

              // Every time the player drops to 1 heart, drop a healing bandage
              if (prevHearts > 1 && p.hearts === 1 && sim.bandages.length === 0) {
                const angle = Math.random() * Math.PI * 2;
                const dropDist = 115 + Math.random() * 55;
                const bx = Math.max(
                  56,
                  Math.min(width - 56, p.x + Math.cos(angle) * dropDist)
                );
                const by = Math.max(
                  horizonY + 52,
                  Math.min(height - 52, p.y + Math.sin(angle) * dropDist)
                );
                sim.bandages.push({
                  id: sim.nextEntityId++,
                  x: bx,
                  y: by,
                  width: 38,
                  height: 20,
                  bobPhase: 0,
                  spawnAnim: 0.2,
                });
                sim.texts.push({
                  x: bx,
                  y: by - 22,
                  vy: -28,
                  text: 'BANDAGE!',
                  color: '#4ADE80',
                  life: 0.95,
                  maxLife: 0.95,
                });
              }

              if (p.hearts <= 0) {
                sound.playGameOver();
                keysRef.current.clear();
                mouseRef.current.down = false;
                stateRef.current = 'GAME_OVER';
                setGameState('GAME_OVER');
              } else {
                sound.playHurt();
              }
              syncHud();
            }
          }

          // Update & collect dropped bandages
          for (let i = sim.bandages.length - 1; i >= 0; i--) {
            const band = sim.bandages[i];
            band.bobPhase += dt * 4.5;
            band.spawnAnim = Math.min(1, band.spawnAnim + dt * 6);

            if (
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
              p.squashX = 1.15;
              p.squashY = 0.88;
              sim.bandages.splice(i, 1);

              spawnBurst(
                band.x,
                band.y,
                ['#4ADE80', '#FFFFFF', '#E22B2B'],
                12,
                70,
                190,
                true
              );
              sim.texts.push({
                x: p.x,
                y: p.y - 36,
                vy: -48,
                text: '+1 HEART',
                color: '#4ADE80',
                life: 0.85,
                maxLife: 0.85,
              });
              sound.playHeal();
              syncHud();
            }
          }

          // Update particles & floating texts
          for (let i = sim.particles.length - 1; i >= 0; i--) {
            const pt = sim.particles[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= 1 - Math.min(1, dt * 4);
            pt.vy *= 1 - Math.min(1, dt * 4);
            pt.rotation += pt.rotSpeed * dt;
            pt.life -= dt;
            if (pt.life <= 0) sim.particles.splice(i, 1);
          }

          for (let i = sim.texts.length - 1; i >= 0; i--) {
            const tx = sim.texts[i];
            tx.y += tx.vy * dt;
            tx.life -= dt;
            if (tx.life <= 0) sim.texts.splice(i, 1);
          }

          // Sync timer in HUD once per second
          const wholeSec = Math.floor(sim.elapsed);
          if (wholeSec !== sim.lastHudSecond) {
            sim.lastHudSecond = wholeSec;
            syncHud();
          }
        }

        // Decay screen shake & hurt flash even during hitstop
        sim.shakeIntensity = Math.max(0, sim.shakeIntensity - dt * 32);
        sim.hurtFlashAlpha = Math.max(0, sim.hurtFlashAlpha - dt * 1.6);
      }

      // Render Frame
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = canvas.width / Math.max(1, width);
          ctx.save();
          ctx.scale(dpr, dpr);

          // Camera shake offset
          if (sim.shakeIntensity > 0.2 && currentState === 'PLAYING') {
            const sx = (Math.random() - 0.5) * sim.shakeIntensity * 2;
            const sy = (Math.random() - 0.5) * sim.shakeIntensity * 2;
            ctx.translate(sx, sy);
          }

          drawDesertBackground(
            ctx,
            width,
            height,
            horizonY,
            decorRef.current,
            currentState === 'TITLE_MENU' ? sim.bestScore : sim.score
          );

          for (const tele of sim.telegraphs) {
            drawSpawnTelegraph(ctx, tele);
          }

          for (const band of sim.bandages) {
            drawBandage(ctx, band);
          }

          // Depth-sort characters by Y coordinate for clean cartoon overlap
          const drawables: { y: number; draw: () => void }[] = [
            {
              y: sim.player.y + sim.player.height / 2,
              draw: () => drawPlayer(ctx, sim.player),
            },
            ...sim.enemies.map((enemy) => ({
              y: enemy.y + enemy.height / 2,
              draw: () => drawEnemy(ctx, enemy, sim.player.x, sim.player.y),
            })),
          ];
          drawables.sort((a, b) => a.y - b.y);
          for (const item of drawables) {
            item.draw();
          }

          for (const b of sim.bullets) {
            drawBullet(ctx, b);
          }

          drawParticles(ctx, sim.particles);
          drawFloatingTexts(ctx, sim.texts);

          // Hurt screen edge flash
          if (sim.hurtFlashAlpha > 0.01) {
            ctx.fillStyle = `rgba(226, 43, 43, ${sim.hurtFlashAlpha})`;
            ctx.fillRect(0, 0, width, height);
          }

          drawReticle(ctx, mouseRef.current.x, mouseRef.current.y, currentState);

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [spawnTelegraphNearEdge, syncHud]);

  return (
    <main
      className={`relative h-screen w-screen overflow-hidden ${
        gameState === 'PLAYING' ? 'cursor-none' : 'cursor-default'
      }`}
    >
      {/* Isolated full-viewport game canvas */}
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-label="BLUE VS RED game arena"
      />

      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          bestScore={hud.bestScore}
          muted={muted}
          onStart={resetAndStartGame}
          onToggleMute={handleToggleMute}
        />
      )}

      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <HudOverlay
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {gameState === 'PAUSED' && (
        <PauseModal onResume={handlePause} onRestart={resetAndStartGame} />
      )}

      {gameState === 'GAME_OVER' && (
        <GameOverScreen
          score={hud.score}
          bestScore={hud.bestScore}
          kills={hud.kills}
          elapsedSeconds={hud.elapsedSeconds}
          onRestart={resetAndStartGame}
        />
      )}
    </main>
  );
}
