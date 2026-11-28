import {
  AvatarConfig,
  AvatarHat,
  Bandage,
  Bullet,
  Cloud,
  DEFAULT_AVATAR,
  DesertPebble,
  DesertRock,
  Enemy,
  FloatingText,
  GameState,
  Particle,
  Player,
  SpawnTelegraph,
} from './types';

const OUTLINE = '#141414';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function getHorizonY(height: number): number {
  return Math.max(108, Math.min(165, Math.round(height * 0.21)));
}

export function createDesertDecor(): {
  rocks: DesertRock[];
  pebbles: DesertPebble[];
  clouds: Cloud[];
} {
  const rocks: DesertRock[] = [
    { xFrac: 0.06, yFrac: 0.24, scale: 1.05, variant: 0 },
    { xFrac: 0.21, yFrac: 0.22, scale: 0.72, variant: 1 },
    { xFrac: 0.43, yFrac: 0.23, scale: 0.85, variant: 2 },
    { xFrac: 0.71, yFrac: 0.225, scale: 0.95, variant: 0 },
    { xFrac: 0.91, yFrac: 0.245, scale: 1.1, variant: 2 },
    { xFrac: 0.04, yFrac: 0.88, scale: 1.15, variant: 1 },
    { xFrac: 0.95, yFrac: 0.87, scale: 1.0, variant: 0 },
  ];

  const pebbleColors = ['#C47D33', '#B46E2A', '#D18D43', '#9E5D20'];
  const pebbles: DesertPebble[] = [];
  for (let i = 0; i < 36; i++) {
    // Deterministic pseudo-random scatter across the sandy ground
    const seed1 = Math.sin(i * 12.9898) * 43758.5453;
    const seed2 = Math.sin(i * 78.233 + 1.7) * 23421.631;
    const fx = seed1 - Math.floor(seed1);
    const fy = seed2 - Math.floor(seed2);
    pebbles.push({
      xFrac: 0.04 + fx * 0.92,
      yFrac: 0.27 + fy * 0.69,
      rx: 4 + (i % 5) * 2.2,
      ry: 2.5 + (i % 3) * 1.4,
      color: pebbleColors[i % pebbleColors.length],
    });
  }

  const clouds: Cloud[] = [
    { x: 0.14, y: 0.34, scale: 0.95, speed: 0.008 },
    { x: 0.52, y: 0.26, scale: 1.15, speed: 0.0055 },
    { x: 0.84, y: 0.44, scale: 0.8, speed: 0.01 },
  ];

  return { rocks, pebbles, clouds };
}

interface DesertTheme {
  skyTop: string;
  skyBottom: string;
  sunColor: string;
  sunHalo: string;
  isNight: boolean;
  cloudColor: string;
  farMountain: string;
  nearMountain: string;
  sandTop: string;
  sandMid: string;
  sandBottom: string;
  dunePatch: string;
  rockPrimary: string;
  rockAccent: string;
  rockDark: string;
}

const DESERT_THEMES: DesertTheme[] = [
  // Tier 0: 0-49 (Classic Sunny Desert)
  {
    skyTop: '#FFD478',
    skyBottom: '#FCE7A2',
    sunColor: '#FFF3B0',
    sunHalo: 'rgba(255, 244, 180, 0.45)',
    isNight: false,
    cloudColor: '#FFF7E0',
    farMountain: '#D97B34',
    nearMountain: '#B85A24',
    sandTop: '#EDB765',
    sandMid: '#E4A34F',
    sandBottom: '#D38B3A',
    dunePatch: 'rgba(181, 108, 36, 0.18)',
    rockPrimary: '#B86228',
    rockAccent: '#D47B38',
    rockDark: '#A45320',
  },
  // Tier 1: 50-99 (Sunset Canyon)
  {
    skyTop: '#FF7058',
    skyBottom: '#FFC371',
    sunColor: '#FFE066',
    sunHalo: 'rgba(255, 160, 90, 0.45)',
    isNight: false,
    cloudColor: '#FFE4C4',
    farMountain: '#A8422B',
    nearMountain: '#7A2B20',
    sandTop: '#E2914C',
    sandMid: '#D47B39',
    sandBottom: '#B85F24',
    dunePatch: 'rgba(122, 43, 32, 0.16)',
    rockPrimary: '#943B24',
    rockAccent: '#B85132',
    rockDark: '#782B1B',
  },
  // Tier 2: 100-149 (Starry Night Desert)
  {
    skyTop: '#1B284C',
    skyBottom: '#4A3B73',
    sunColor: '#FFF5CC',
    sunHalo: 'rgba(235, 228, 255, 0.28)',
    isNight: true,
    cloudColor: '#9088B8',
    farMountain: '#5E426E',
    nearMountain: '#3F2B4F',
    sandTop: '#C9965E',
    sandMid: '#B88148',
    sandBottom: '#9A6433',
    dunePatch: 'rgba(54, 34, 68, 0.18)',
    rockPrimary: '#734E57',
    rockAccent: '#91666A',
    rockDark: '#593A46',
  },
  // Tier 3: 150-199 (Oasis Mirage / Red Rock)
  {
    skyTop: '#6CC6C9',
    skyBottom: '#FCE2A6',
    sunColor: '#FFF7C2',
    sunHalo: 'rgba(255, 245, 190, 0.45)',
    isNight: false,
    cloudColor: '#FFFFFF',
    farMountain: '#C94D2B',
    nearMountain: '#96341C',
    sandTop: '#E8A85C',
    sandMid: '#DC9242',
    sandBottom: '#C47729',
    dunePatch: 'rgba(150, 52, 28, 0.16)',
    rockPrimary: '#A84426',
    rockAccent: '#C95E38',
    rockDark: '#87331B',
  },
  // Tier 4: 200-249 (Crimson Volcanic Mesa)
  {
    skyTop: '#B9314F',
    skyBottom: '#F29F67',
    sunColor: '#FFE599',
    sunHalo: 'rgba(255, 190, 120, 0.4)',
    isNight: false,
    cloudColor: '#FFD6BA',
    farMountain: '#6E2535',
    nearMountain: '#4A1824',
    sandTop: '#D9865B',
    sandMid: '#C76F44',
    sandBottom: '#A65430',
    dunePatch: 'rgba(74, 24, 36, 0.18)',
    rockPrimary: '#7D303A',
    rockAccent: '#A1464E',
    rockDark: '#592028',
  },
  // Tier 5: 250+ (Golden Twilight Dunes)
  {
    skyTop: '#2E4C6D',
    skyBottom: '#E07A5F',
    sunColor: '#FFF1B8',
    sunHalo: 'rgba(255, 220, 150, 0.35)',
    isNight: true,
    cloudColor: '#D6B8B0',
    farMountain: '#5C3D5E',
    nearMountain: '#3D2642',
    sandTop: '#DF9B5A',
    sandMid: '#CC8141',
    sandBottom: '#AA642C',
    dunePatch: 'rgba(61, 38, 66, 0.17)',
    rockPrimary: '#784852',
    rockAccent: '#995E66',
    rockDark: '#57333C',
  },
];

function drawCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  cloudColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = cloudColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-36, 10);
  ctx.arc(-22, 2, 14, Math.PI * 0.65, Math.PI * 1.85);
  ctx.arc(-2, -6, 19, Math.PI * 1.05, Math.PI * 1.95);
  ctx.arc(20, 1, 14, Math.PI * 1.25, Math.PI * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCartoonRock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  variant: 0 | 1 | 2,
  theme: DesertTheme
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 20, 20, 0.18)';
  ctx.beginPath();
  ctx.ellipse(2, 10, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = OUTLINE;
  ctx.lineJoin = 'round';

  if (variant === 0) {
    ctx.fillStyle = theme.rockPrimary;
    ctx.beginPath();
    ctx.moveTo(-26, 8);
    ctx.lineTo(-20, -14);
    ctx.lineTo(-4, -22);
    ctx.lineTo(14, -15);
    ctx.lineTo(26, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sunlit facet
    ctx.fillStyle = theme.rockAccent;
    ctx.beginPath();
    ctx.moveTo(-18, -12);
    ctx.lineTo(-4, -19);
    ctx.lineTo(2, -5);
    ctx.lineTo(-14, 2);
    ctx.closePath();
    ctx.fill();
  } else if (variant === 1) {
    ctx.fillStyle = theme.rockDark;
    ctx.beginPath();
    ctx.moveTo(-22, 8);
    ctx.lineTo(-15, -18);
    ctx.lineTo(4, -14);
    ctx.lineTo(20, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small companion rock
    ctx.fillStyle = theme.rockAccent;
    ctx.beginPath();
    ctx.moveTo(8, 9);
    ctx.lineTo(15, -4);
    ctx.lineTo(27, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = theme.rockPrimary;
    ctx.beginPath();
    ctx.moveTo(-28, 7);
    ctx.lineTo(-18, -10);
    ctx.lineTo(0, -16);
    ctx.lineTo(18, -9);
    ctx.lineTo(25, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crack detail
    ctx.beginPath();
    ctx.moveTo(-4, -15);
    ctx.lineTo(0, -4);
    ctx.lineTo(-5, 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawDesertBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  decor: { rocks: DesertRock[]; pebbles: DesertPebble[]; clouds: Cloud[] },
  score = 0
) {
  const themeIndex = Math.floor(Math.max(0, score) / 50) % DESERT_THEMES.length;
  const theme = DESERT_THEMES[themeIndex];

  // 1. Desert sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // Stars during night tier
  if (theme.isNight) {
    ctx.fillStyle = '#FFF7D6';
    for (let i = 0; i < 24; i++) {
      const sx = ((Math.sin(i * 41.2) * 0.5 + 0.5) * 0.94 + 0.03) * width;
      const sy = ((Math.cos(i * 19.7) * 0.5 + 0.5) * 0.62 + 0.08) * horizonY;
      const sr = i % 3 === 0 ? 2.4 : 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cartoon Sun / Moon
  const sunX = width * 0.82;
  const sunY = horizonY * 0.42;
  ctx.fillStyle = theme.sunHalo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = theme.sunColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (theme.isNight) {
    ctx.fillStyle = theme.skyTop;
    ctx.beginPath();
    ctx.arc(sunX + 10, sunY - 5, 19, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drifting clouds
  for (const cloud of decor.clouds) {
    drawCloud(ctx, cloud.x * width, cloud.y * horizonY, cloud.scale, theme.cloudColor);
  }

  // 2. Far desert mountains / mesas
  ctx.fillStyle = theme.farMountain;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, horizonY + 2);
  ctx.lineTo(width * 0.07, horizonY - 46);
  ctx.lineTo(width * 0.16, horizonY - 46);
  ctx.lineTo(width * 0.24, horizonY - 12);
  ctx.lineTo(width * 0.34, horizonY - 62);
  ctx.lineTo(width * 0.44, horizonY - 22);
  ctx.lineTo(width * 0.56, horizonY - 52);
  ctx.lineTo(width * 0.68, horizonY - 52);
  ctx.lineTo(width * 0.76, horizonY - 14);
  ctx.lineTo(width * 0.88, horizonY - 68);
  ctx.lineTo(width * 0.96, horizonY - 34);
  ctx.lineTo(width + 10, horizonY - 18);
  ctx.lineTo(width + 10, horizonY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Closer brown/terracotta foothills
  ctx.fillStyle = theme.nearMountain;
  ctx.beginPath();
  ctx.moveTo(-10, horizonY + 2);
  ctx.lineTo(width * 0.11, horizonY - 28);
  ctx.lineTo(width * 0.22, horizonY - 8);
  ctx.lineTo(width * 0.39, horizonY - 34);
  ctx.lineTo(width * 0.51, horizonY - 10);
  ctx.lineTo(width * 0.65, horizonY - 32);
  ctx.lineTo(width * 0.82, horizonY - 12);
  ctx.lineTo(width * 0.93, horizonY - 30);
  ctx.lineTo(width + 10, horizonY - 6);
  ctx.lineTo(width + 10, horizonY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. Sandy desert ground
  const sandGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  sandGrad.addColorStop(0, theme.sandTop);
  sandGrad.addColorStop(0.45, theme.sandMid);
  sandGrad.addColorStop(1, theme.sandBottom);
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Horizon line
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.lineTo(width, horizonY);
  ctx.stroke();

  // Subtle cartoon sand dunes / patches
  ctx.fillStyle = theme.dunePatch;
  ctx.beginPath();
  ctx.ellipse(width * 0.24, height * 0.48, width * 0.18, 22, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(width * 0.72, height * 0.68, width * 0.22, 26, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(width * 0.48, height * 0.86, width * 0.16, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scattered sand pebbles & lines
  for (const p of decor.pebbles) {
    const px = p.xFrac * width;
    const py = Math.max(horizonY + 18, p.yFrac * height);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(px, py, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cartoon desert rocks framing the horizon & corners
  for (const r of decor.rocks) {
    const rx = r.xFrac * width;
    const ry = Math.max(horizonY + 8, r.yFrac * height);
    drawCartoonRock(ctx, rx, ry, r.scale, r.variant, theme);
  }
}

export function drawBandage(ctx: CanvasRenderingContext2D, bandage: Bandage) {
  const bob = Math.sin(bandage.bobPhase) * 4;
  const pulse = 1 + Math.sin(bandage.bobPhase * 1.4) * 0.06;

  ctx.save();
  ctx.translate(bandage.x, bandage.y);

  // Pulsing heal aura ring on sand
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeStyle = '#16A34A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 14, 24 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 13, 18 * bandage.spawnAnim, 6 * bandage.spawnAnim, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, bob);
  ctx.rotate(-0.22);
  ctx.scale(bandage.spawnAnim, bandage.spawnAnim);

  const w = bandage.width;
  const h = bandage.height;

  // Adhesive bandage strip
  ctx.fillStyle = '#F7D9B4';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Perforation dots on left & right flaps
  ctx.fillStyle = '#C99E6D';
  for (const dx of [-13, -9, 9, 13]) {
    for (const dy of [-4, 0, 4]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White sterile center pad
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -9, -h / 2 + 1.5, 18, h - 3, 2);
  ctx.fill();
  ctx.stroke();

  // Bold red healing cross
  ctx.fillStyle = '#E22B2B';
  ctx.fillRect(-2, -6, 4, 12);
  ctx.fillRect(-6, -2, 12, 4);

  ctx.restore();
}

export function drawSpawnTelegraph(ctx: CanvasRenderingContext2D, tele: SpawnTelegraph) {
  const progress = 1 - tele.timer / tele.duration;
  const pulse = 0.8 + Math.sin(progress * Math.PI * 4) * 0.15;

  ctx.save();
  ctx.translate(tele.x, tele.y);

  // Warning ring on sand
  ctx.strokeStyle = '#E12D2D';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(0, tele.height * 0.35, 24 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Exclamation indicator
  ctx.fillStyle = '#E12D2D';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -10 - progress * 8, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, -9.5 - progress * 8);

  ctx.restore();
}

function drawCanvasHat(
  ctx: CanvasRenderingContext2D,
  hat: AvatarHat,
  w: number,
  top: number
) {
  if (hat === 'none') return;
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (hat === 'cowboy') {
    // Cowboy hat brim & crown
    ctx.fillStyle = '#B86228';
    ctx.beginPath();
    ctx.ellipse(0, top + 1, w * 0.72, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D47B38';
    ctx.beginPath();
    ctx.moveTo(-15, top + 1);
    ctx.lineTo(-11, top - 16);
    ctx.quadraticCurveTo(0, top - 20, 11, top - 16);
    ctx.lineTo(15, top + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hat band
    ctx.fillStyle = '#FFE066';
    ctx.fillRect(-13, top - 4, 26, 4);
  } else if (hat === 'crown') {
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.moveTo(-16, top + 2);
    ctx.lineTo(-18, top - 15);
    ctx.lineTo(-8, top - 7);
    ctx.lineTo(0, top - 19);
    ctx.lineTo(8, top - 7);
    ctx.lineTo(18, top - 15);
    ctx.lineTo(16, top + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E22B2B';
    ctx.beginPath();
    ctx.arc(0, top - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'bandana') {
    ctx.fillStyle = '#E22B2B';
    drawRoundedRect(ctx, -w / 2 - 1, top + 4, w + 2, 11, 4);
    ctx.fill();
    ctx.stroke();
    // Bandana tie tails on left
    ctx.beginPath();
    ctx.moveTo(-w / 2, top + 9);
    ctx.lineTo(-w / 2 - 11, top + 4);
    ctx.lineTo(-w / 2 - 8, top + 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'spikes') {
    // Rockstar hair spikes!
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.moveTo(-18, top + 2);
    ctx.lineTo(-15, top - 14);
    ctx.lineTo(-6, top - 5);
    ctx.lineTo(0, top - 20);
    ctx.lineTo(7, top - 6);
    ctx.lineTo(16, top - 15);
    ctx.lineTo(19, top + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'headphones') {
    // Headband arc
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, top + 8, w * 0.54, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, top + 8, w * 0.54, Math.PI, 0);
    ctx.stroke();

    // Ear cups
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.fillStyle = '#E22B2B';
    drawRoundedRect(ctx, -w / 2 - 7, top + 12, 9, 18, 4);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, w / 2 - 2, top + 12, 9, 18, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  options?: {
    bodyColor?: string;
    avatar?: AvatarConfig;
    label?: string;
    isLocal?: boolean;
    knockedOut?: boolean;
  }
) {
  const avatar = options?.avatar ?? DEFAULT_AVATAR;
  const knockedOut = options?.knockedOut ?? false;
  const bodyColor = options?.bodyColor ?? avatar.color ?? '#1E6FF5';
  const isFlashingOff =
    !knockedOut &&
    player.invulnTimer > 0 &&
    Math.floor(player.invulnTimer * 16) % 2 === 0;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 20, 20, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, player.height / 2 + 4, player.width * 0.52, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (knockedOut || isFlashingOff) {
    ctx.globalAlpha = 0.45;
  }

  const bounce = knockedOut ? 0 : Math.abs(Math.sin(player.walkPhase)) * -4;
  ctx.translate(0, bounce);
  ctx.scale(player.squashX, player.squashY);

  const w = player.width;
  const h = player.height;
  const left = -w / 2;
  const top = -h / 2;

  // Body (Large rectangle with bold black outline)
  ctx.fillStyle = player.invulnTimer > 0.85 ? '#93C5FD' : bodyColor;
  drawRoundedRect(ctx, left, top, w, h, 7);
  ctx.fill();

  // Inner cartoon shading
  ctx.save();
  drawRoundedRect(ctx, left, top, w, h, 7);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(left, top, w, 9);
  ctx.fillStyle = 'rgba(10, 20, 50, 0.22)';
  ctx.fillRect(left, top + h - 10, w, 10);
  ctx.restore();

  // Bold black outline
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, left, top, w, h, 7);
  ctx.stroke();

  // Eyes tracking aim direction slightly
  const lookX = Math.cos(player.aimAngle) * 2.5;
  const lookY = Math.sin(player.aimAngle) * 2;
  const eyeY = top + h * 0.36;
  const eyeOffset = w * 0.22;

  if (knockedOut) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 4, eyeY - 4);
    ctx.lineTo(-eyeOffset + 4, eyeY + 4);
    ctx.moveTo(-eyeOffset + 4, eyeY - 4);
    ctx.lineTo(-eyeOffset - 4, eyeY + 4);
    ctx.moveTo(eyeOffset - 4, eyeY - 4);
    ctx.lineTo(eyeOffset + 4, eyeY + 4);
    ctx.moveTo(eyeOffset + 4, eyeY - 4);
    ctx.lineTo(eyeOffset - 4, eyeY + 4);
    ctx.stroke();
  } else if (player.isBlinking && avatar.eyes !== 'cool') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 5 + lookX, eyeY + lookY);
    ctx.lineTo(-eyeOffset + 5 + lookX, eyeY + lookY);
    ctx.moveTo(eyeOffset - 5 + lookX, eyeY + lookY);
    ctx.lineTo(eyeOffset + 5 + lookX, eyeY + lookY);
    ctx.stroke();
  } else if (avatar.eyes === 'cool') {
    // Cool sunglasses
    ctx.fillStyle = '#141414';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    drawRoundedRect(ctx, -eyeOffset - 8 + lookX, eyeY - 6 + lookY, 15, 11, 3);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, eyeOffset - 7 + lookX, eyeY - 6 + lookY, 15, 11, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3 + lookX, eyeY - 2 + lookY);
    ctx.lineTo(3 + lookX, eyeY - 2 + lookY);
    ctx.stroke();
    // Glint
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 5 + lookX, eyeY - 3 + lookY);
    ctx.lineTo(-eyeOffset - 1 + lookX, eyeY + 1 + lookY);
    ctx.moveTo(eyeOffset - 4 + lookX, eyeY - 3 + lookY);
    ctx.lineTo(eyeOffset + lookX, eyeY + 1 + lookY);
    ctx.stroke();
  } else if (avatar.eyes === 'happy') {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-eyeOffset + lookX, eyeY + 2 + lookY, 5.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeOffset + lookX, eyeY + 2 + lookY, 5.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (avatar.eyes === 'stars') {
    for (const ex of [-eyeOffset + lookX, eyeOffset + lookX]) {
      ctx.fillStyle = '#FFE066';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 7 : 3.2;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(ex + Math.cos(a) * r, eyeY + lookY + Math.sin(a) * r);
        else ctx.lineTo(ex + Math.cos(a) * r, eyeY + lookY + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Classic oval eyes (with optional fierce brow)
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(-eyeOffset + lookX, eyeY + lookY, 5.2, 8.2, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeOffset + lookX, eyeY + lookY, 5.2, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-eyeOffset + lookX - 1.5, eyeY + lookY - 3, 2, 0, Math.PI * 2);
    ctx.arc(eyeOffset + lookX - 1.5, eyeY + lookY - 3, 2, 0, Math.PI * 2);
    ctx.fill();

    if (avatar.eyes === 'fierce') {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-eyeOffset - 5 + lookX, eyeY - 11 + lookY);
      ctx.lineTo(-eyeOffset + 4 + lookX, eyeY - 7 + lookY);
      ctx.moveTo(eyeOffset + 5 + lookX, eyeY - 11 + lookY);
      ctx.lineTo(eyeOffset - 4 + lookX, eyeY - 7 + lookY);
      ctx.stroke();
    }
  }

  // Expressive Mouth
  const mouthY = top + h * 0.66;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';

  if (knockedOut) {
    ctx.beginPath();
    ctx.moveTo(-8, mouthY + 3);
    ctx.quadraticCurveTo(0, mouthY - 5, 8, mouthY + 3);
    ctx.stroke();
  } else if (player.invulnTimer > 0.35) {
    ctx.beginPath();
    ctx.moveTo(-8, mouthY + 2);
    ctx.lineTo(-3, mouthY - 2);
    ctx.lineTo(2, mouthY + 2);
    ctx.lineTo(7, mouthY - 2);
    ctx.stroke();
  } else if (player.muzzleFlashTimer > 0 || avatar.mouth === 'open') {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(lookX * 0.6, mouthY, 5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (avatar.mouth === 'grin') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-9 + lookX * 0.5, mouthY - 2);
    ctx.quadraticCurveTo(lookX * 0.5, mouthY + 9, 9 + lookX * 0.5, mouthY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (avatar.mouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(-6 + lookX * 0.5, mouthY + 1);
    ctx.quadraticCurveTo(3 + lookX * 0.5, mouthY + 3, 9 + lookX * 0.5, mouthY - 3);
    ctx.stroke();
  } else if (avatar.mouth === 'mustache') {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(lookX * 0.5, mouthY - 1);
    ctx.quadraticCurveTo(-8 + lookX * 0.5, mouthY - 6, -11 + lookX * 0.5, mouthY + 2);
    ctx.quadraticCurveTo(-4 + lookX * 0.5, mouthY + 3, lookX * 0.5, mouthY + 1);
    ctx.quadraticCurveTo(4 + lookX * 0.5, mouthY + 3, 11 + lookX * 0.5, mouthY + 2);
    ctx.quadraticCurveTo(8 + lookX * 0.5, mouthY - 6, lookX * 0.5, mouthY - 1);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-8 + lookX * 0.5, mouthY - 1);
    ctx.quadraticCurveTo(lookX * 0.5, mouthY + 5, 8 + lookX * 0.5, mouthY - 1);
    ctx.stroke();
  }

  // Draw Hat / Headwear
  drawCanvasHat(ctx, avatar.hat, w, top);

  // Cartoon Gun / Blaster rotated toward mouse pointer
  if (!knockedOut) {
    ctx.save();
    ctx.translate(0, 4);
    ctx.rotate(player.aimAngle);
    const flipY = Math.cos(player.aimAngle) < 0 ? -1 : 1;
    ctx.scale(1, flipY);

    const kick = player.gunRecoil;
    const gunX = w * 0.42 - kick;

    const gunPalette =
      avatar.gun === 'gold'
        ? { handle: '#78350F', barrel: '#FBBF24', tip: '#FEF08A' }
        : avatar.gun === 'crimson'
          ? { handle: '#450A0A', barrel: '#DC2626', tip: '#FCA5A5' }
          : avatar.gun === 'cyber'
            ? { handle: '#1E293B', barrel: '#0EA5E9', tip: '#A5F3FC' }
            : { handle: '#3B4252', barrel: '#5B657A', tip: '#F59E0B' };

    // Gun handle
    ctx.fillStyle = gunPalette.handle;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    drawRoundedRect(ctx, gunX - 2, 1, 8, 12, 2);
    ctx.fill();
    ctx.stroke();

    // Gun barrel body
    ctx.fillStyle = gunPalette.barrel;
    drawRoundedRect(ctx, gunX - 4, -7, 24, 11, 3);
    ctx.fill();
    ctx.stroke();

    // Barrel accent stripe
    ctx.fillStyle = gunPalette.tip;
    ctx.fillRect(gunX + 13, -5, 5, 7);

    // Muzzle flash
    if (player.muzzleFlashTimer > 0) {
      ctx.fillStyle = '#FFF066';
      ctx.strokeStyle = '#FF7B00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gunX + 21, -2);
      ctx.lineTo(gunX + 34, -9);
      ctx.lineTo(gunX + 29, -2);
      ctx.lineTo(gunX + 37, 2);
      ctx.lineTo(gunX + 28, 4);
      ctx.lineTo(gunX + 32, 10);
      ctx.lineTo(gunX + 20, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // Player Name Label above head in Multiplayer
  if (options?.label) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = OUTLINE;
    const labelY = avatar.hat === 'none' || avatar.hat === 'bandana' ? top - 10 : top - 24;
    const labelText = options.isLocal ? `${options.label} (YOU)` : options.label;
    ctx.strokeText(labelText, 0, labelY);
    ctx.fillStyle = options.isLocal ? '#FFE066' : '#FFFFFF';
    ctx.fillText(labelText, 0, labelY);
    ctx.restore();
  }

  ctx.restore();
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  targetX: number,
  targetY: number
) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(
    0,
    enemy.height / 2 + 3,
    enemy.width * 0.5 * enemy.spawnAnim,
    7.5 * enemy.spawnAnim,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const hop = Math.abs(Math.sin(enemy.wobblePhase)) * -4.5;
  const tilt = Math.sin(enemy.wobblePhase) * 0.05;
  ctx.translate(0, hop);
  ctx.rotate(tilt);

  const popScale = enemy.spawnAnim;
  ctx.scale(popScale, popScale);

  const w = enemy.width;
  const h = enemy.height;
  const left = -w / 2;
  const top = -h / 2;

  // Red rectangular character body
  ctx.fillStyle = enemy.hitFlash > 0 ? '#FFFFFF' : '#E22B2B';
  drawRoundedRect(ctx, left, top, w, h, 6);
  ctx.fill();

  // Inner cartoon shading
  ctx.save();
  drawRoundedRect(ctx, left, top, w, h, 6);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(left, top, w, 7);
  ctx.fillStyle = 'rgba(110, 10, 10, 0.26)';
  ctx.fillRect(left, top + h - 8, w, 8);
  ctx.restore();

  // Bold black outline
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  drawRoundedRect(ctx, left, top, w, h, 6);
  ctx.stroke();

  // Eyes looking toward player
  const angleToTarget = Math.atan2(targetY - enemy.y, targetX - enemy.x);
  const lookX = Math.cos(angleToTarget) * 2;
  const lookY = Math.sin(angleToTarget) * 1.5;

  const eyeY = top + h * 0.37;
  const eyeOffset = w * 0.22;

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(-eyeOffset + lookX, eyeY + lookY, 4.4, 7.2, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeOffset + lookX, eyeY + lookY, 4.4, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-eyeOffset + lookX - 1.2, eyeY + lookY - 2.4, 1.6, 0, Math.PI * 2);
  ctx.arc(eyeOffset + lookX - 1.2, eyeY + lookY - 2.4, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Expressive brows & mouths based on mood
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const mouthY = top + h * 0.69;

  if (enemy.mood === 'angry') {
    // Angry V-brows
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 5, eyeY - 10);
    ctx.lineTo(-eyeOffset + 4, eyeY - 6);
    ctx.moveTo(eyeOffset + 5, eyeY - 10);
    ctx.lineTo(eyeOffset - 4, eyeY - 6);
    ctx.stroke();

    // Scowl
    ctx.beginPath();
    ctx.moveTo(-7, mouthY + 3);
    ctx.quadraticCurveTo(0, mouthY - 3, 7, mouthY + 3);
    ctx.stroke();
  } else if (enemy.mood === 'mischievous') {
    // One raised brow, wide toothy grin
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 5, eyeY - 9);
    ctx.lineTo(-eyeOffset + 4, eyeY - 7);
    ctx.moveTo(eyeOffset - 4, eyeY - 11);
    ctx.lineTo(eyeOffset + 5, eyeY - 8);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-8, mouthY - 2);
    ctx.quadraticCurveTo(0, mouthY + 7, 8, mouthY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (enemy.mood === 'fierce') {
    // Sharp furrowed brows & jagged teeth mouth
    ctx.beginPath();
    ctx.moveTo(-eyeOffset - 4, eyeY - 10);
    ctx.lineTo(-2, eyeY - 6);
    ctx.moveTo(eyeOffset + 4, eyeY - 10);
    ctx.lineTo(2, eyeY - 6);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, -8, mouthY - 3, 16, 7, 2);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2.5, mouthY - 3);
    ctx.lineTo(-2.5, mouthY + 4);
    ctx.moveTo(2.5, mouthY - 3);
    ctx.lineTo(2.5, mouthY + 4);
    ctx.stroke();
  } else {
    // 'shocked' / manic expression
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, mouthY, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  ctx.save();

  // Motion trail
  ctx.strokeStyle = 'rgba(255, 224, 71, 0.6)';
  ctx.lineWidth = b.radius * 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.prevX, b.prevY);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // Bullet body
  ctx.fillStyle = '#FFE44D';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bright core
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(b.x - 1.5, b.y - 1.5, b.radius * 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const p of particles) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = p.alpha * ratio;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;

    if (p.shape === 'rect') {
      const s = p.size * (0.4 + ratio * 0.6);
      ctx.fillRect(-s / 2, -s / 2, s, s);
      if (p.outlined) {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-s / 2, -s / 2, s, s);
      }
    } else if (p.shape === 'star') {
      const spikes = 5;
      const outer = p.size * (0.6 + (1 - ratio) * 0.7);
      const inner = outer * 0.45;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / spikes;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      if (p.outlined) {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * ratio, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  for (const t of texts) {
    const ratio = Math.max(0, t.life / t.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.font = '700 18px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

export function drawReticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gameState: GameState
) {
  if (gameState !== 'PLAYING') return;

  ctx.save();
  ctx.translate(x, y);

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair ticks
  const ticks = [
    [0, -16, 0, -7],
    [0, 7, 0, 16],
    [-16, 0, -7, 0],
    [7, 0, 16, 0],
  ];
  for (const [x1, y1, x2, y2] of ticks) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#FFE44D';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  ctx.restore();
}
