import { User, onAuthStateChanged } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AvatarModal } from './components/AvatarModal';
import { GameOverScreen } from './components/GameOverScreen';
import { HudOverlay } from './components/HudOverlay';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import {
  auth,
  completeRedirectSignIn,
  firebaseProjectId,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  CloudPlayerInputDoc,
  CloudRoomDoc,
  HostCloudMatchSim,
  cloudRoomToSnapshot,
  createCloudRoom,
  getSpawnPos,
  joinCloudRoom,
  leaveCloudRoom,
  subscribePublicRooms,
  subscribeRoom,
  subscribeRoomPlayerDoc,
  syncHostLobbyState,
  updateMyCloudPlayer,
} from './game/cloudMultiplayer';
import {
  MP_ARENA_HEIGHT,
  MP_ARENA_WIDTH,
  MP_HORIZON_Y,
  MpGameEvent,
  MpRoomSnapshot,
  RoomSummary,
} from './game/multiplayerTypes';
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
  AvatarConfig,
  Bandage,
  Bullet,
  DEFAULT_AVATAR,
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
const PLAYER_NAME_KEY = 'blue_vs_red_player_name';
const AVATAR_KEY = 'blue_vs_red_avatar';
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

function loadPlayerName(): string {
  try {
    return localStorage.getItem(PLAYER_NAME_KEY) || 'Blue Hero';
  } catch {
    return 'Blue Hero';
  }
}

function loadAvatar(): AvatarConfig {
  try {
    const raw = localStorage.getItem(AVATAR_KEY);
    if (!raw) return DEFAULT_AVATAR;
    const parsed = JSON.parse(raw) as Partial<AvatarConfig>;
    return {
      color: typeof parsed.color === 'string' ? parsed.color : DEFAULT_AVATAR.color,
      hat: parsed.hat ?? DEFAULT_AVATAR.hat,
      eyes: parsed.eyes ?? DEFAULT_AVATAR.eyes,
      mouth: parsed.mouth ?? DEFAULT_AVATAR.mouth,
      gun: parsed.gun ?? DEFAULT_AVATAR.gun,
    };
  } catch {
    return DEFAULT_AVATAR;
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
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    hearts: 3,
    maxHearts: 3,
    score: 0,
    bestScore: loadBestScore(),
    kills: 0,
    elapsedSeconds: 0,
    isInvulnerable: false,
  }));

  // Custom Avatar & Cloud Multiplayer UI / Auth state
  const [avatar, setAvatar] = useState<AvatarConfig>(() => loadAvatar());
  const [avatarModalOpen, setAvatarModalOpen] = useState<boolean>(false);
  const [mpModalOpen, setMpModalOpen] = useState<boolean>(false);
  const [mpMenuOpen, setMpMenuOpen] = useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [mpBusy, setMpBusy] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [myMpId, setMyMpId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [roomList, setRoomList] = useState<RoomSummary[]>([]);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [currentRoom, setCurrentRoom] = useState<MpRoomSnapshot | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  const avatarRef = useRef<AvatarConfig>(avatar);
  const playerNameRef = useRef<string>(playerName);
  const myMpIdRef = useRef<string | null>(null);
  const mpRoomRef = useRef<MpRoomSnapshot | null>(null);
  const cloudRoomDocRef = useRef<CloudRoomDoc | null>(null);
  const playerDocsRef = useRef<Map<string, CloudPlayerInputDoc>>(new Map());
  const hostSimRef = useRef<HostCloudMatchSim | null>(null);
  const isMultiplayerRef = useRef<boolean>(false);
  const lastEventSeqRef = useRef<number>(0);
  const localMpPosRef = useRef<{
    x: number;
    y: number;
    aimAngle: number;
    walkPhase: number;
    shooting: boolean;
  }>({
    x: MP_ARENA_WIDTH * 0.5,
    y: MP_ARENA_HEIGHT * 0.56,
    aimAngle: 0,
    walkPhase: 0,
    shooting: false,
  });
  const mpParticlesRef = useRef<Particle[]>([]);
  const mpTextsRef = useRef<FloatingText[]>([]);
  const mpHurtFlashRef = useRef<number>(0);
  const mpShakeRef = useRef<number>(0);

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

  const spawnBurstIn = useCallback(
    (
      targetParticles: Particle[],
      x: number,
      y: number,
      colors: string[],
      count: number,
      speedMin: number,
      speedMax: number,
      outlined = true
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        targetParticles.push({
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
    },
    []
  );

  const processMpEvents = useCallback(
    (events: MpGameEvent[]) => {
      for (const ev of events) {
        const seq = ev.seq ?? 0;
        if (seq > 0 && seq <= lastEventSeqRef.current) continue;
        if (seq > lastEventSeqRef.current) {
          lastEventSeqRef.current = seq;
        }

        if (ev.type === 'shoot') {
          if (ev.playerId === myMpIdRef.current) {
            sound.playShoot();
            mpShakeRef.current = Math.max(mpShakeRef.current, 2.0);
          }
        } else if (ev.type === 'hit') {
          sound.playHit();
          mpShakeRef.current = Math.max(mpShakeRef.current, 3.2);
          spawnBurstIn(
            mpParticlesRef.current,
            ev.x,
            ev.y,
            ['#E22B2B', '#FF5252', '#B31818', '#FFE44D'],
            10,
            90,
            240,
            true
          );
          mpTextsRef.current.push({
            x: ev.x,
            y: ev.y - 16,
            vy: -55,
            text: '+1',
            color: '#FFE44D',
            life: 0.65,
            maxLife: 0.65,
          });
        } else if (ev.type === 'hurt') {
          if (ev.playerId === myMpIdRef.current) {
            sound.playHurt();
            mpHurtFlashRef.current = 0.42;
            mpShakeRef.current = 11;
          }
          spawnBurstIn(
            mpParticlesRef.current,
            ev.x,
            ev.y,
            ['#1E6FF5', '#8BD3FF', '#FFFFFF'],
            10,
            80,
            220,
            true
          );
        } else if (ev.type === 'bandage') {
          mpTextsRef.current.push({
            x: ev.x,
            y: ev.y - 22,
            vy: -28,
            text: 'BANDAGE!',
            color: '#4ADE80',
            life: 0.95,
            maxLife: 0.95,
          });
        } else if (ev.type === 'heal') {
          sound.playHeal();
          spawnBurstIn(
            mpParticlesRef.current,
            ev.x,
            ev.y,
            ['#4ADE80', '#FFFFFF', '#E22B2B'],
            12,
            70,
            190,
            true
          );
          mpTextsRef.current.push({
            x: ev.x,
            y: ev.y - 34,
            vy: -48,
            text: '+1 HEART',
            color: '#4ADE80',
            life: 0.85,
            maxLife: 0.85,
          });
        } else if (ev.type === 'milestone') {
          mpTextsRef.current.push({
            x: ev.x,
            y: ev.y,
            vy: -18,
            text: 'NEW BACKGROUND!',
            color: '#FFFFFF',
            life: 1.4,
            maxLife: 1.4,
          });
        } else if (ev.type === 'hardmode') {
          mpTextsRef.current.push({
            x: ev.x,
            y: ev.y,
            vy: -16,
            text: '100+ HARD MODE!',
            color: '#FF5252',
            life: 1.8,
            maxLife: 1.8,
          });
        }
      }
    },
    [spawnBurstIn]
  );

  // Track Firebase Authentication state for online multiplayer
  useEffect(() => {
    void completeRedirectSignIn().catch((err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setRoomError(
          `Domain "${host}" needs to be added to Firebase Authorized Domains in project "${firebaseProjectId}".`
        );
      } else if (code) {
        setRoomError(`Google Sign-In failed (${code}). Please try again.`);
      }
    });

    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      myMpIdRef.current = user?.uid ?? null;
      setMyMpId(user?.uid ?? null);
      setAuthReady(true);

      if (!user) {
        setRoomList([]);
        setActiveRoomCode(null);
        cloudRoomDocRef.current = null;
        mpRoomRef.current = null;
        hostSimRef.current = null;
        playerDocsRef.current.clear();
        isMultiplayerRef.current = false;
        setCurrentRoom(null);
        setMpMenuOpen(false);
        if (stateRef.current !== 'TITLE_MENU') {
          stateRef.current = 'TITLE_MENU';
          setGameState('TITLE_MENU');
        }
      } else if (playerNameRef.current === 'Blue Hero' && user.displayName) {
        const firstWord = user.displayName.trim().split(/\s+/)[0]?.slice(0, 14);
        if (firstWord) {
          setPlayerName(firstWord);
          playerNameRef.current = firstWord;
        }
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to public online rooms while signed in
  useEffect(() => {
    if (!authUser) {
      setRoomList([]);
      return;
    }
    const unsub = subscribePublicRooms((rooms) => {
      setRoomList(rooms);
      setConnectionError(null);
    });
    return () => unsub();
  }, [authUser]);

  // Subscribe to the active room document
  useEffect(() => {
    if (!activeRoomCode || !authUser) return;
    const uid = authUser.uid;
    const unsub = subscribeRoom(activeRoomCode, (roomDoc) => {
      if (!roomDoc || !roomDoc.playerUids.includes(uid) || roomDoc.status === 'CLOSED') {
        cloudRoomDocRef.current = null;
        mpRoomRef.current = null;
        hostSimRef.current = null;
        playerDocsRef.current.clear();
        isMultiplayerRef.current = false;
        setActiveRoomCode(null);
        setCurrentRoom(null);
        setMpMenuOpen(false);
        if (stateRef.current !== 'TITLE_MENU') {
          stateRef.current = 'TITLE_MENU';
          setGameState('TITLE_MENU');
        }
        return;
      }

      const prevStatus = mpRoomRef.current?.status;
      cloudRoomDocRef.current = roomDoc;
      const snapshot = cloudRoomToSnapshot(roomDoc);

      if (snapshot.bestScore > simRef.current.bestScore) {
        simRef.current.bestScore = snapshot.bestScore;
        saveBestScore(snapshot.bestScore);
      }

      const isLocalHostSimActive =
        roomDoc.hostUid === uid &&
        roomDoc.status === 'PLAYING' &&
        hostSimRef.current !== null &&
        hostSimRef.current.code === roomDoc.code;

      if (!isLocalHostSimActive) {
        mpRoomRef.current = snapshot;
        setCurrentRoom(snapshot);
      }
      setRoomError(null);

      if (roomDoc.status === 'PLAYING') {
        isMultiplayerRef.current = true;
        setMpModalOpen(false);
        const mySlot = Math.max(0, roomDoc.playerUids.indexOf(uid));

        if (prevStatus !== 'PLAYING') {
          const spawn = getSpawnPos(mySlot);
          localMpPosRef.current = {
            x: spawn.x,
            y: spawn.y,
            aimAngle: 0,
            walkPhase: 0,
            shooting: false,
          };
          lastEventSeqRef.current = 0;
          mpParticlesRef.current = [];
          mpTextsRef.current = [];
          mpHurtFlashRef.current = 0;
          mpShakeRef.current = 0;
          sound.playStart();
        }

        // If host changed mid-match, take over authoritative simulation
        if (roomDoc.hostUid === uid && !hostSimRef.current) {
          const sim = new HostCloudMatchSim(
            roomDoc.code,
            uid,
            roomDoc.playerUids,
            playerDocsRef.current,
            Math.max(roomDoc.bestScore, simRef.current.bestScore),
            roomDoc.playerStates
          );
          sim.score = roomDoc.score;
          sim.kills = roomDoc.kills;
          sim.elapsed = roomDoc.elapsed;
          sim.enemies = roomDoc.enemies.map((e) => ({
            ...e,
            speed: e.speed ?? 135,
          }));
          sim.telegraphs = roomDoc.telegraphs.map((t) => ({
            ...t,
            width: t.width ?? 40,
            speed: t.speed ?? 135,
            mood: t.mood ?? 'angry',
          }));
          sim.bandages = roomDoc.bandages.map((b) => ({ ...b }));
          sim.players = sim.players.map((p) => {
            const existing = roomDoc.playerStates.find((ep) => ep.id === p.id);
            return existing
              ? {
                  ...p,
                  x: existing.x,
                  y: existing.y,
                  aimAngle: existing.aimAngle,
                  hearts: existing.hearts,
                  maxHearts: existing.maxHearts,
                  invulnTimer: existing.invulnTimer,
                  kills: existing.kills,
                  score: existing.score,
                  alive: existing.alive,
                }
              : p;
          });
          const maxSeq = roomDoc.events.reduce(
            (acc, ev) => Math.max(acc, ev.seq ?? 0),
            0
          );
          sim.nextEventSeq = maxSeq + 1;
          lastEventSeqRef.current = Math.max(lastEventSeqRef.current, maxSeq);
          hostSimRef.current = sim;
        }

        if (stateRef.current !== 'PLAYING') {
          stateRef.current = 'PLAYING';
          setGameState('PLAYING');
        }

        if (!isLocalHostSimActive) {
          processMpEvents(snapshot.events);
          const me = snapshot.players.find((p) => p.id === uid);
          setHud({
            hearts: me ? me.hearts : 0,
            maxHearts: me ? me.maxHearts : 3,
            score: snapshot.score,
            bestScore: Math.max(snapshot.bestScore, simRef.current.bestScore),
            kills: snapshot.kills,
            elapsedSeconds: snapshot.elapsed,
            isInvulnerable: me ? me.invulnTimer > 0 : false,
          });
        }
      } else if (roomDoc.status === 'GAME_OVER') {
        hostSimRef.current = null;
        isMultiplayerRef.current = true;
        setMpMenuOpen(false);
        if (prevStatus !== 'GAME_OVER') {
          sound.playGameOver();
          keysRef.current.clear();
          mouseRef.current.down = false;
        }
        const me = snapshot.players.find((p) => p.id === uid);
        setHud({
          hearts: me ? me.hearts : 0,
          maxHearts: me ? me.maxHearts : 3,
          score: snapshot.score,
          bestScore: Math.max(snapshot.bestScore, simRef.current.bestScore),
          kills: snapshot.kills,
          elapsedSeconds: snapshot.elapsed,
          isInvulnerable: false,
        });
        stateRef.current = 'GAME_OVER';
        setGameState('GAME_OVER');
      } else {
        hostSimRef.current = null;
      }
    });

    return () => unsub();
  }, [activeRoomCode, authUser, processMpEvents]);

  // Host subscribes individually to each joined player's subcollection doc
  const rosterKey = currentRoom?.players.map((p) => p.id).join(',') ??
    cloudRoomDocRef.current?.playerUids.join(',') ??
    '';
  const currentHostUid = cloudRoomDocRef.current?.hostUid ?? currentRoom?.hostId ?? '';
  useEffect(() => {
    const uid = authUser?.uid;
    const roomDoc = cloudRoomDocRef.current;
    if (!activeRoomCode || !uid || !roomDoc || roomDoc.hostUid !== uid) {
      playerDocsRef.current.clear();
      return;
    }

    const uids = [...roomDoc.playerUids];
    const unsubs = uids.map((memberUid) =>
      subscribeRoomPlayerDoc(activeRoomCode, memberUid, (pDoc) => {
        if (pDoc) {
          playerDocsRef.current.set(memberUid, pDoc);
        } else {
          playerDocsRef.current.delete(memberUid);
        }
        const latestRoom = cloudRoomDocRef.current;
        if (
          latestRoom &&
          latestRoom.hostUid === uid &&
          latestRoom.status === 'LOBBY'
        ) {
          void syncHostLobbyState(activeRoomCode, latestRoom, playerDocsRef.current);
        }
      })
    );

    if (roomDoc.status === 'LOBBY') {
      void syncHostLobbyState(activeRoomCode, roomDoc, playerDocsRef.current);
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [activeRoomCode, authUser?.uid, currentHostUid, rosterKey]);

  const handleSignIn = useCallback(async () => {
    // Trigger Google popup immediately inside user click gesture
    const signInPromise = signInWithGoogle();
    sound.startMusic();
    setAuthBusy(true);
    setConnectionError(null);
    setRoomError(null);
    try {
      const cred = await signInPromise;
      if (cred?.user) {
        setAuthUser(cred.user);
        myMpIdRef.current = cred.user.uid;
        setMyMpId(cred.user.uid);
      }
    } catch (err: unknown) {
      console.error('Google Sign-In error:', err);
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setRoomError('Sign-in window was closed. Click SIGN IN WITH GOOGLE to finish signing in.');
      } else if (code === 'auth/cancelled-popup-request') {
        setRoomError('Sign-in was interrupted. Click SIGN IN WITH GOOGLE again.');
      } else if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setRoomError(
          'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click SIGN IN WITH GOOGLE again.'
        );
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setRoomError(
          `Google Sign-In needs "${host}" added to Firebase Authorized Domains (project: ${firebaseProjectId}).`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setRoomError(
          `Google Sign-In is not enabled yet in Firebase Authentication for project "${firebaseProjectId}".`
        );
      } else {
        setRoomError(`Google Sign-In failed${code ? ` (${code})` : ''}. Please try again.`);
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (activeRoomCode && authUser) {
      await leaveCloudRoom(activeRoomCode, authUser.uid);
    }
    await signOutUser();
  }, [activeRoomCode, authUser]);

  const handleChangeName = useCallback((name: string) => {
    setPlayerName(name);
    playerNameRef.current = name;
    try {
      localStorage.setItem(PLAYER_NAME_KEY, name);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleChangeAvatar = useCallback(
    (next: AvatarConfig) => {
      setAvatar(next);
      avatarRef.current = next;
      try {
        localStorage.setItem(AVATAR_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      const roomDoc = cloudRoomDocRef.current;
      if (activeRoomCode && authUser && roomDoc) {
        const slot = Math.max(0, roomDoc.playerUids.indexOf(authUser.uid));
        void updateMyCloudPlayer(activeRoomCode, authUser.uid, {
          name: playerNameRef.current,
          slot,
          avatar: next,
          x: localMpPosRef.current.x,
          y: localMpPosRef.current.y,
          aimAngle: localMpPosRef.current.aimAngle,
          shooting: localMpPosRef.current.shooting,
          walkPhase: localMpPosRef.current.walkPhase,
        });
      }
    },
    [activeRoomCode, authUser]
  );

  // Sync name edits to Firestore player doc while in lobby (debounced)
  useEffect(() => {
    const roomDoc = cloudRoomDocRef.current;
    if (!activeRoomCode || !authUser || !roomDoc || roomDoc.status !== 'LOBBY') {
      return;
    }
    const timer = window.setTimeout(() => {
      const latest = cloudRoomDocRef.current;
      if (!latest) return;
      const slot = Math.max(0, latest.playerUids.indexOf(authUser.uid));
      void updateMyCloudPlayer(activeRoomCode, authUser.uid, {
        name: playerName,
        slot,
        avatar: avatarRef.current,
        x: localMpPosRef.current.x,
        y: localMpPosRef.current.y,
        aimAngle: localMpPosRef.current.aimAngle,
        shooting: false,
        walkPhase: 0,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeRoomCode, authUser, playerName]);

  const handleOpenMultiplayer = useCallback(() => {
    sound.startMusic();
    setRoomError(null);
    setMpModalOpen(true);
  }, []);

  const handleCreateRoom = useCallback(async () => {
    if (!authUser) return;
    sound.startMusic();
    setRoomError(null);
    setMpBusy(true);
    try {
      const code = await createCloudRoom(authUser.uid, playerNameRef.current, avatarRef.current);
      setActiveRoomCode(code);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setMpBusy(false);
    }
  }, [authUser]);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      if (!authUser) return;
      sound.startMusic();
      setRoomError(null);
      setMpBusy(true);
      try {
        const joinedCode = await joinCloudRoom(
          code,
          authUser.uid,
          playerNameRef.current,
          avatarRef.current
        );
        setActiveRoomCode(joinedCode);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Could not join room.');
      } finally {
        setMpBusy(false);
      }
    },
    [authUser]
  );

  const handleLeaveRoom = useCallback(async () => {
    const code = activeRoomCode;
    const uid = authUser?.uid;
    hostSimRef.current = null;
    cloudRoomDocRef.current = null;
    mpRoomRef.current = null;
    playerDocsRef.current.clear();
    isMultiplayerRef.current = false;
    setActiveRoomCode(null);
    setMpMenuOpen(false);
    setCurrentRoom(null);
    setRoomError(null);
    stateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');

    if (code && uid) {
      await leaveCloudRoom(code, uid);
    }
  }, [activeRoomCode, authUser]);

  const handleStartMultiplayerMatch = useCallback(async () => {
    const roomDoc = cloudRoomDocRef.current;
    if (!authUser || !roomDoc || roomDoc.hostUid !== authUser.uid) return;
    sound.startMusic();
    setMpBusy(true);
    setRoomError(null);
    try {
      const mySlot = Math.max(0, roomDoc.playerUids.indexOf(authUser.uid));
      const spawn = getSpawnPos(mySlot);
      localMpPosRef.current = {
        x: spawn.x,
        y: spawn.y,
        aimAngle: 0,
        walkPhase: 0,
        shooting: false,
      };
      lastEventSeqRef.current = 0;
      mpParticlesRef.current = [];
      mpTextsRef.current = [];
      mpHurtFlashRef.current = 0;
      mpShakeRef.current = 0;

      const sim = new HostCloudMatchSim(
        roomDoc.code,
        authUser.uid,
        roomDoc.playerUids,
        playerDocsRef.current,
        Math.max(roomDoc.bestScore, simRef.current.bestScore),
        roomDoc.playerStates
      );
      hostSimRef.current = sim;
      const snap = sim.toSnapshot();
      mpRoomRef.current = snap;
      setCurrentRoom(snap);
      isMultiplayerRef.current = true;
      setMpModalOpen(false);
      setMpMenuOpen(false);
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
      sound.playStart();
      await sim.flushToFirestore();
    } catch {
      setRoomError('Could not start match. Please try again.');
    } finally {
      setMpBusy(false);
    }
  }, [authUser]);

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
        sx = padX + Math.random() * 40;
        sy = minY + Math.random() * Math.max(40, maxY - minY);
      } else if (side === 1) {
        sx = width - padX - Math.random() * 40;
        sy = minY + Math.random() * Math.max(40, maxY - minY);
      } else if (side === 2) {
        sx = padX + Math.random() * Math.max(80, width - padX * 2);
        sy = maxY - Math.random() * 26;
      } else {
        sx = padX + Math.random() * Math.max(80, width - padX * 2);
        sy = minY + Math.random() * 32;
      }

      const dx = sx - sim.player.x;
      const dy = sy - sim.player.y;
      if (Math.hypot(dx, dy) > 210) break;
    }

    const difficulty = Math.min(1, sim.elapsed / 80);
    const hardBonus = sim.score >= 100 ? 1 + Math.min(1.2, (sim.score - 100) / 150) : 0;
    const sizeScale = 0.92 + Math.random() * 0.2;
    const speed = 110 + difficulty * 65 + hardBonus * 42 + Math.random() * 35;
    const mood = MOODS[Math.floor(Math.random() * MOODS.length)];
    const w = Math.round(38 * sizeScale);
    const h = Math.round(52 * sizeScale);
    const telegraphDur = sim.score >= 100 ? 0.34 : 0.48;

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
        timer: telegraphDur,
        duration: telegraphDur,
        width: w,
        height: h,
        speed,
        mood,
      });
    }
  }, []);

  const resetAndStartGame = useCallback(() => {
    // If in multiplayer mode, only host restarts the cloud room match
    if (isMultiplayerRef.current && cloudRoomDocRef.current) {
      if (cloudRoomDocRef.current.hostUid === myMpIdRef.current) {
        void handleStartMultiplayerMatch();
      }
      return;
    }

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

    for (let i = 0; i < 3; i++) {
      spawnTelegraphNearEdge(true);
    }

    isMultiplayerRef.current = false;
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
    syncHud();
    sound.playStart();
  }, [handleStartMultiplayerMatch, spawnTelegraphNearEdge, syncHud]);

  const handlePauseOrLeave = useCallback(() => {
    if (isMultiplayerRef.current) {
      keysRef.current.clear();
      mouseRef.current.down = false;
      setMpMenuOpen((prev) => !prev);
      return;
    }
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

  const handleBackToLobby = useCallback(() => {
    keysRef.current.clear();
    mouseRef.current.down = false;
    if (isMultiplayerRef.current) {
      handleLeaveRoom();
      return;
    }

    const { width, height } = sizeRef.current;
    const horizonY = getHorizonY(height);
    const sim = simRef.current;
    sim.player.x = width * 0.5;
    sim.player.y = horizonY + (height - horizonY) * 0.56;
    sim.player.hearts = 3;
    sim.player.invulnTimer = 0;
    sim.player.gunRecoil = 0;
    sim.player.muzzleFlashTimer = 0;
    sim.telegraphs = [];
    sim.bandages = [];
    sim.bullets = [];
    sim.particles = [];
    sim.texts = [];
    sim.hurtFlashAlpha = 0;
    sim.shakeIntensity = 0;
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
    stateRef.current = 'TITLE_MENU';
    setGameState('TITLE_MENU');
    syncHud();
  }, [handleLeaveRoom, syncHud]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleToggleMusic = useCallback(() => {
    const nextEnabled = sound.toggleMusic();
    setMusicEnabled(nextEnabled);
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

      const horizonY = getHorizonY(h);
      const p = simRef.current.player;
      p.x = Math.max(p.width / 2 + 12, Math.min(w - p.width / 2 - 12, p.x));
      p.y = Math.max(horizonY + p.height * 0.45, Math.min(h - p.height / 2 - 12, p.y));
    };

    handleResize();

    const onKeyDown = (e: KeyboardEvent) => {
      // Do not intercept typing inside Multiplayer name/code inputs
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        return;
      }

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
          handlePauseOrLeave();
          return;
        }
      }

      if (
        stateRef.current === 'TITLE_MENU' &&
        !mpModalOpen &&
        !avatarModalOpen &&
        (code === 'Enter' || code === 'Space')
      ) {
        resetAndStartGame();
        return;
      }

      if (
        stateRef.current === 'GAME_OVER' &&
        code === 'Enter' &&
        (!isMultiplayerRef.current || mpRoomRef.current?.hostId === myMpIdRef.current)
      ) {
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
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, form')) return;

      // Unlock Rocker's High music on first canvas interaction
      sound.startMusic();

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
  }, [avatarModalOpen, handlePauseOrLeave, mpModalOpen, resetAndStartGame]);

  // Isolated 60fps requestAnimationFrame Simulation + Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hostSyncAccum = 0;
    let clientSyncAccum = 0;
    let lastClientSent = { x: 0, y: 0, aim: 0, shooting: false };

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

      // Cloud Multiplayer Client Input, Host Simulation, & Visual FX Decay
      if (isMultiplayerRef.current && currentState === 'PLAYING') {
        const myUid = myMpIdRef.current;
        const roomDoc = cloudRoomDocRef.current;
        const baseRoom = mpRoomRef.current;
        const me = baseRoom?.players.find((p) => p.id === myUid);

        if (me?.alive && !mpMenuOpen) {
          const keys = keysRef.current;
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

          const lp = localMpPosRef.current;
          lp.x = Math.max(39, Math.min(MP_ARENA_WIDTH - 39, lp.x + moveX * 315 * dt));
          lp.y = Math.max(
            MP_HORIZON_Y + 28,
            Math.min(MP_ARENA_HEIGHT - 45, lp.y + moveY * 315 * dt)
          );
          lp.walkPhase = moveX !== 0 || moveY !== 0 ? lp.walkPhase + dt * 15 : 0;

          if (mouseRef.current.hasMoved) {
            const scaleX = width / MP_ARENA_WIDTH;
            const scaleY = height / MP_ARENA_HEIGHT;
            const arenaMouseX = mouseRef.current.x / Math.max(0.01, scaleX);
            const arenaMouseY = mouseRef.current.y / Math.max(0.01, scaleY);
            lp.aimAngle = Math.atan2(arenaMouseY - lp.y, arenaMouseX - lp.x);
          }
          lp.shooting = mouseRef.current.down || keys.has('Space');
        } else {
          localMpPosRef.current.shooting = false;
          localMpPosRef.current.walkPhase = 0;
        }

        if (hostSimRef.current && roomDoc && myUid && roomDoc.hostUid === myUid) {
          const hostSim = hostSimRef.current;
          hostSim.syncRoster(roomDoc.playerUids, playerDocsRef.current, {
            x: localMpPosRef.current.x,
            y: localMpPosRef.current.y,
            aimAngle: localMpPosRef.current.aimAngle,
            shooting: localMpPosRef.current.shooting,
            walkPhase: localMpPosRef.current.walkPhase,
            name: playerNameRef.current,
            avatar: avatarRef.current,
          });
          const statusChanged = hostSim.step(dt);
          const snap = hostSim.toSnapshot();
          mpRoomRef.current = snap;
          processMpEvents(snap.events);

          if (snap.bestScore > sim.bestScore) {
            sim.bestScore = snap.bestScore;
            saveBestScore(snap.bestScore);
          }

          const hostMe = snap.players.find((p) => p.id === myUid);
          setHud({
            hearts: hostMe ? hostMe.hearts : 0,
            maxHearts: hostMe ? hostMe.maxHearts : 3,
            score: snap.score,
            bestScore: Math.max(snap.bestScore, sim.bestScore),
            kills: snap.kills,
            elapsedSeconds: snap.elapsed,
            isInvulnerable: hostMe ? hostMe.invulnTimer > 0 : false,
          });

          hostSyncAccum += dt;
          if (statusChanged || hostSyncAccum >= 0.11) {
            hostSyncAccum = 0;
            void hostSim.flushToFirestore();
          }

          if (statusChanged && hostSim.status === 'GAME_OVER') {
            hostSimRef.current = null;
            sound.playGameOver();
            keysRef.current.clear();
            mouseRef.current.down = false;
            setCurrentRoom(snap);
            stateRef.current = 'GAME_OVER';
            setGameState('GAME_OVER');
          }
        } else if (roomDoc && myUid && roomDoc.hostUid !== myUid) {
          // Non-host player pushes position, aim, and shooting to their own subdoc
          const lp = localMpPosRef.current;
          const shootChanged = lp.shooting !== lastClientSent.shooting;
          const moved =
            Math.hypot(lp.x - lastClientSent.x, lp.y - lastClientSent.y) > 2 ||
            Math.abs(lp.aimAngle - lastClientSent.aim) > 0.04;
          clientSyncAccum += dt;

          if (shootChanged || (moved && clientSyncAccum >= 0.085) || clientSyncAccum >= 0.35) {
            clientSyncAccum = 0;
            lastClientSent = {
              x: lp.x,
              y: lp.y,
              aim: lp.aimAngle,
              shooting: lp.shooting,
            };
            const slot = Math.max(0, roomDoc.playerUids.indexOf(myUid));
            void updateMyCloudPlayer(roomDoc.code, myUid, {
              name: playerNameRef.current,
              slot,
              avatar: avatarRef.current,
              x: lp.x,
              y: lp.y,
              aimAngle: lp.aimAngle,
              shooting: lp.shooting,
              walkPhase: lp.walkPhase,
            });
          }
        }

        mpShakeRef.current = Math.max(0, mpShakeRef.current - dt * 32);
        mpHurtFlashRef.current = Math.max(0, mpHurtFlashRef.current - dt * 1.6);

        for (let i = mpParticlesRef.current.length - 1; i >= 0; i--) {
          const pt = mpParticlesRef.current[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 1 - Math.min(1, dt * 4);
          pt.vy *= 1 - Math.min(1, dt * 4);
          pt.rotation += pt.rotSpeed * dt;
          pt.life -= dt;
          if (pt.life <= 0) mpParticlesRef.current.splice(i, 1);
        }

        for (let i = mpTextsRef.current.length - 1; i >= 0; i--) {
          const tx = mpTextsRef.current[i];
          tx.y += tx.vy * dt;
          tx.life -= dt;
          if (tx.life <= 0) mpTextsRef.current.splice(i, 1);
        }
      }

      // Solo Gameplay Simulation
      if (!isMultiplayerRef.current && currentState === 'PLAYING') {
        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        } else {
          sim.elapsed += dt;
          const p = sim.player;
          const keys = keysRef.current;

          if (mouseRef.current.hasMoved) {
            p.aimAngle = Math.atan2(mouseRef.current.y - p.y, mouseRef.current.x - p.x);
          }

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

          p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
          p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);
          p.gunRecoil = Math.max(0, p.gunRecoil - dt * 48);
          p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
          p.invulnTimer = Math.max(0, p.invulnTimer - dt);
          p.shootCooldown = Math.max(0, p.shootCooldown - dt);

          p.blinkTimer -= dt;
          if (p.blinkTimer <= 0) {
            p.isBlinking = !p.isBlinking;
            p.blinkTimer = p.isBlinking ? 0.1 : 2.2 + Math.random() * 2.5;
          }

          if ((mouseRef.current.down || keys.has('Space')) && p.shootCooldown <= 0) {
            fireBullet();
          }

          const difficulty = Math.min(1, sim.elapsed / 75);
          const hardBonus = sim.score >= 100 ? 1 + Math.min(1.2, (sim.score - 100) / 150) : 0;
          const maxClones = Math.round(9 + difficulty * 18 + hardBonus * 10);
          const baseInterval = Math.max(0.42, 1.45 - difficulty * 1.0);
          const scorePace =
            sim.score >= 100
              ? Math.max(0.48, 0.66 - Math.min(0.18, (sim.score - 100) * 0.0012))
              : 1;
          const spawnInterval = Math.max(0.22, baseInterval * scorePace);

          sim.spawnTimer -= dt;
          const activeCount = sim.enemies.length + sim.telegraphs.length;
          if (sim.spawnTimer <= 0 && activeCount < maxClones) {
            const toSpawn = Math.min(sim.score >= 100 ? 2 : 1, maxClones - activeCount);
            for (let s = 0; s < toSpawn; s++) {
              spawnTelegraphNearEdge(false);
            }
            sim.spawnTimer = spawnInterval;
          }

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
              spawnBurstIn(sim.particles, t.x, t.y + 12, ['#D48F44', '#C4762C'], 5, 35, 85, false);
              sim.telegraphs.splice(i, 1);
            }
          }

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
              spawnBurstIn(
                sim.particles,
                victim.x,
                victim.y,
                ['#E22B2B', '#FF5252', '#B31818', '#FFE44D'],
                11,
                90,
                250,
                true
              );

              const prevScore = sim.score;
              const prevScoreTier = Math.floor(prevScore / 50);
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
              if (prevScore < 100 && sim.score >= 100) {
                sim.texts.push({
                  x: width * 0.5,
                  y: horizonY + 72,
                  vy: -16,
                  text: '100+ HARD MODE!',
                  color: '#FF5252',
                  life: 1.8,
                  maxLife: 1.8,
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
            const chaseSpeedMult =
              sim.score >= 100 ? 1.18 + Math.min(0.24, (sim.score - 100) * 0.0015) : 1;
            e.vx = (steerX / steerLen) * e.speed * chaseSpeedMult;
            e.vy = (steerY / steerLen) * e.speed * chaseSpeedMult;
            e.x += e.vx * dt;
            e.y += e.vy * dt;

            e.x = Math.max(e.width / 2 + 8, Math.min(width - e.width / 2 - 8, e.x));
            e.y = Math.max(
              horizonY + e.height * 0.42,
              Math.min(height - e.height / 2 - 8, e.y)
            );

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

              const kx = (e.x - p.x) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
              const ky = (e.y - p.y) / (Math.hypot(e.x - p.x, e.y - p.y) || 1);
              e.x += kx * 44;
              e.y += ky * 44;

              spawnBurstIn(
                sim.particles,
                p.x,
                p.y,
                ['#1E6FF5', '#8BD3FF', '#FFFFFF'],
                10,
                80,
                220,
                true
              );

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

              spawnBurstIn(
                sim.particles,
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

          const wholeSec = Math.floor(sim.elapsed);
          if (wholeSec !== sim.lastHudSecond) {
            sim.lastHudSecond = wholeSec;
            syncHud();
          }
        }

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

          if (isMultiplayerRef.current && mpRoomRef.current) {
            // Render Multiplayer Arena scaled cleanly to viewport
            const room = mpRoomRef.current;
            const scaleX = width / MP_ARENA_WIDTH;
            const scaleY = height / MP_ARENA_HEIGHT;

            ctx.save();
            ctx.scale(scaleX, scaleY);

            if (mpShakeRef.current > 0.2 && currentState === 'PLAYING') {
              const sx = (Math.random() - 0.5) * mpShakeRef.current * 2;
              const sy = (Math.random() - 0.5) * mpShakeRef.current * 2;
              ctx.translate(sx, sy);
            }

            drawDesertBackground(
              ctx,
              MP_ARENA_WIDTH,
              MP_ARENA_HEIGHT,
              MP_HORIZON_Y,
              decorRef.current,
              room.score
            );

            for (const tele of room.telegraphs) {
              drawSpawnTelegraph(ctx, {
                ...tele,
                width: 40,
                speed: 0,
                mood: 'angry',
              });
            }

            for (const band of room.bandages) {
              drawBandage(ctx, band);
            }

            const aliveTarget =
              room.players.find((pl) => pl.id === myMpIdRef.current && pl.alive) ??
              room.players.find((pl) => pl.alive) ??
              room.players[0];

            const drawables: { y: number; draw: () => void }[] = [
              ...room.players.map((pl) => {
                const isMe = pl.id === myMpIdRef.current;
                const useLocalPrediction =
                  isMe && pl.alive && currentState === 'PLAYING' && !hostSimRef.current;
                const px = useLocalPrediction ? localMpPosRef.current.x : pl.x;
                const py = useLocalPrediction ? localMpPosRef.current.y : pl.y;
                const pAim = useLocalPrediction ? localMpPosRef.current.aimAngle : pl.aimAngle;
                const pWalk = useLocalPrediction ? localMpPosRef.current.walkPhase : pl.walkPhase;
                return {
                  y: py + 31,
                  draw: () =>
                    drawPlayer(
                      ctx,
                      {
                        x: px,
                        y: py,
                        width: 46,
                        height: 62,
                        vx: 0,
                        vy: 0,
                        aimAngle: pAim,
                        hearts: pl.hearts,
                        maxHearts: pl.maxHearts,
                        invulnTimer: pl.invulnTimer,
                        shootCooldown: 0,
                        gunRecoil: pl.gunRecoil,
                        muzzleFlashTimer: pl.muzzleFlashTimer,
                        squashX: 1,
                        squashY: 1,
                        walkPhase: pWalk,
                        blinkTimer: 1,
                        isBlinking: false,
                      },
                      {
                        avatar: pl.avatar ?? { ...DEFAULT_AVATAR, color: pl.color },
                        bodyColor: pl.avatar?.color ?? pl.color,
                        label: pl.name,
                        isLocal: isMe,
                        knockedOut: !pl.alive,
                      }
                    ),
                };
              }),
              ...room.enemies.map((enemy) => ({
                y: enemy.y + enemy.height / 2,
                draw: () =>
                  drawEnemy(
                    ctx,
                    { ...enemy, vx: 0, vy: 0, speed: 0, hitFlash: 0 },
                    aliveTarget ? aliveTarget.x : MP_ARENA_WIDTH * 0.5,
                    aliveTarget ? aliveTarget.y : MP_ARENA_HEIGHT * 0.5
                  ),
              })),
            ];

            drawables.sort((a, b) => a.y - b.y);
            for (const item of drawables) {
              item.draw();
            }

            for (const b of room.bullets) {
              drawBullet(ctx, {
                x: b.x,
                y: b.y,
                prevX: b.prevX,
                prevY: b.prevY,
                vx: 0,
                vy: 0,
                radius: b.radius,
                life: 1,
              });
            }

            drawParticles(ctx, mpParticlesRef.current);
            drawFloatingTexts(ctx, mpTextsRef.current);

            if (mpHurtFlashRef.current > 0.01) {
              ctx.fillStyle = `rgba(226, 43, 43, ${mpHurtFlashRef.current})`;
              ctx.fillRect(0, 0, MP_ARENA_WIDTH, MP_ARENA_HEIGHT);
            }

            ctx.restore();
            drawReticle(ctx, mouseRef.current.x, mouseRef.current.y, currentState);
          } else {
            // Render Solo / Title Screen Arena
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

            const drawables: { y: number; draw: () => void }[] = [
              {
                y: sim.player.y + sim.player.height / 2,
                draw: () => drawPlayer(ctx, sim.player, { avatar: avatarRef.current }),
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

            if (sim.hurtFlashAlpha > 0.01) {
              ctx.fillStyle = `rgba(226, 43, 43, ${sim.hurtFlashAlpha})`;
              ctx.fillRect(0, 0, width, height);
            }

            drawReticle(ctx, mouseRef.current.x, mouseRef.current.y, currentState);
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [mpMenuOpen, processMpEvents, spawnBurstIn, spawnTelegraphNearEdge, syncHud]);

  return (
    <main
      className={`relative h-screen w-screen overflow-hidden ${
        gameState === 'PLAYING' && !mpMenuOpen ? 'cursor-none' : 'cursor-default'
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
          musicEnabled={musicEnabled}
          onlineRoomCount={roomList.length}
          avatar={avatar}
          onStart={resetAndStartGame}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenAvatar={() => {
            sound.startMusic();
            setAvatarModalOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
        />
      )}

      {avatarModalOpen && gameState === 'TITLE_MENU' && (
        <AvatarModal
          avatar={avatar}
          onChange={handleChangeAvatar}
          onClose={() => setAvatarModalOpen(false)}
        />
      )}

      {mpModalOpen && gameState === 'TITLE_MENU' && (
        <MultiplayerModal
          authReady={authReady}
          userSignedIn={Boolean(authUser)}
          userEmail={authUser?.email ?? null}
          authBusy={authBusy}
          busyAction={mpBusy}
          connectionError={connectionError}
          playerId={myMpId}
          playerName={playerName}
          onChangeName={handleChangeName}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          rooms={roomList}
          currentRoom={currentRoom}
          roomError={roomError}
          onCreateRoom={() => void handleCreateRoom()}
          onJoinRoom={(code) => void handleJoinRoom(code)}
          onLeaveRoom={() => void handleLeaveRoom()}
          onStartMatch={() => void handleStartMultiplayerMatch()}
          onClose={() => setMpModalOpen(false)}
        />
      )}

      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <HudOverlay
          hud={hud}
          muted={muted}
          musicEnabled={musicEnabled}
          isMultiplayer={isMultiplayerRef.current}
          roomCode={currentRoom?.code}
          squadCount={currentRoom?.players.length ?? 1}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onPauseOrLeave={handlePauseOrLeave}
        />
      )}

      {(gameState === 'PAUSED' || (gameState === 'PLAYING' && mpMenuOpen)) && (
        <PauseModal
          isMultiplayer={isMultiplayerRef.current}
          onResume={handlePauseOrLeave}
          onRestart={resetAndStartGame}
          onBackToLobby={handleBackToLobby}
        />
      )}

      {gameState === 'GAME_OVER' && (
        <GameOverScreen
          score={hud.score}
          bestScore={hud.bestScore}
          kills={hud.kills}
          elapsedSeconds={hud.elapsedSeconds}
          isMultiplayer={isMultiplayerRef.current}
          isHost={!isMultiplayerRef.current || currentRoom?.hostId === myMpId}
          avatar={avatar}
          onRestart={resetAndStartGame}
          onLeaveMultiplayer={() => void handleLeaveRoom()}
        />
      )}
    </main>
  );
}
