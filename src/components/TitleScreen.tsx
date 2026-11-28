import { Music, Users, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  bestScore: number;
  muted: boolean;
  musicEnabled: boolean;
  onlineRoomCount: number;
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

export function TitleScreen({
  bestScore,
  muted,
  musicEnabled,
  onlineRoomCount,
  onStart,
  onOpenMultiplayer,
  onToggleMute,
  onToggleMusic,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-5 sm:py-8">
      {/* Top Bar with Multiplayer button right at the top of the screen */}
      <div className="flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="font-score text-xs sm:text-sm font-bold text-[#141414] bg-[#FFF6DF]/90 px-3.5 py-2 rounded-xl cartoon-box whitespace-nowrap">
          {bestScore > 0 ? `BEST · ${bestScore}` : 'DESERT SURVIVAL'}
        </div>

        {/* Center-top Multiplayer button */}
        <button
          type="button"
          onClick={onOpenMultiplayer}
          className="font-display flex items-center gap-2 rounded-xl bg-[#1E6FF5] px-4 sm:px-6 py-2.5 text-sm sm:text-base font-bold tracking-wide text-white cartoon-btn hover:bg-[#175DD4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE066] cursor-pointer whitespace-nowrap"
        >
          <Users className="h-5 w-5" />
          <span>MULTIPLAYER</span>
          <span className="font-score rounded-md bg-[#141414]/25 px-2 py-0.5 text-xs">
            {onlineRoomCount > 0 ? `${onlineRoomCount} ROOMS` : 'MAX 4'}
          </span>
        </button>

        {/* Audio controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={musicEnabled ? 'Turn off Rocker\'s High music' : 'Play Rocker\'s High music'}
            title="Rocker's High Music"
            className={`flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[#141414] cartoon-btn cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] whitespace-nowrap ${
              musicEnabled && !muted ? 'bg-[#FFE066]' : 'bg-[#FFF6DF]'
            }`}
          >
            <Music className="h-4 w-4" />
            <span className="hidden sm:inline">ROCKER&apos;S HIGH</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute' : 'Mute'}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF6DF] text-[#141414] cartoon-btn cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5]"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Center Lockup */}
      <div className="flex flex-col items-center text-center max-w-2xl">
        {/* Character Duel Emblem */}
        <div className="mb-3 flex items-end justify-center gap-6 sm:gap-10" aria-hidden="true">
          {/* Blue Hero Preview */}
          <svg width="82" height="94" viewBox="0 0 82 94" fill="none">
            <ellipse cx="38" cy="86" rx="26" ry="6" fill="rgba(20,20,20,0.22)" />
            <rect
              x="12"
              y="14"
              width="48"
              height="68"
              rx="8"
              fill="#1E6FF5"
              stroke="#141414"
              strokeWidth="4"
            />
            <ellipse cx="27" cy="40" rx="5.5" ry="9" fill="#141414" />
            <ellipse cx="45" cy="40" rx="5.5" ry="9" fill="#141414" />
            <circle cx="25.5" cy="36.5" r="2" fill="#FFFFFF" />
            <circle cx="43.5" cy="36.5" r="2" fill="#FFFFFF" />
            <path
              d="M27 59 Q36 65 45 59"
              stroke="#141414"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Gun */}
            <rect
              x="53"
              y="46"
              width="25"
              height="11"
              rx="3"
              fill="#5B657A"
              stroke="#141414"
              strokeWidth="3.2"
            />
            <rect x="70" y="48" width="5" height="7" fill="#F59E0B" />
            <rect
              x="54"
              y="55"
              width="9"
              height="12"
              rx="2"
              fill="#3B4252"
              stroke="#141414"
              strokeWidth="3"
            />
          </svg>

          <span className="font-display text-3xl font-bold text-[#FFE066] cartoon-outline pb-6">
            VS
          </span>

          {/* Red Enemy Preview */}
          <svg width="72" height="86" viewBox="0 0 72 86" fill="none">
            <ellipse cx="36" cy="79" rx="22" ry="5.5" fill="rgba(20,20,20,0.22)" />
            <rect
              x="14"
              y="18"
              width="44"
              height="58"
              rx="7"
              fill="#E22B2B"
              stroke="#141414"
              strokeWidth="4"
            />
            <ellipse cx="27" cy="41" rx="4.8" ry="8" fill="#141414" />
            <ellipse cx="45" cy="41" rx="4.8" ry="8" fill="#141414" />
            <circle cx="25.5" cy="38" r="1.8" fill="#FFFFFF" />
            <circle cx="43.5" cy="38" r="1.8" fill="#FFFFFF" />
            <path
              d="M21 29 L31 33 M51 29 L41 33"
              stroke="#141414"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M27 59 Q36 53 45 59"
              stroke="#141414"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Game Title */}
        <h1 className="font-display text-5xl font-bold tracking-tight sm:text-7xl leading-none mb-3">
          <span className="text-[#2D82FF] cartoon-outline-lg">BLUE</span>{' '}
          <span className="text-[#FFE066] cartoon-outline-lg">VS</span>{' '}
          <span className="text-[#F03838] cartoon-outline-lg">RED</span>
        </h1>

        <p className="mb-6 max-w-md rounded-xl bg-[#FFF6DF]/90 px-5 py-2.5 text-sm font-semibold text-[#141414] cartoon-box sm:text-base">
          Blast red clones solo or team up with up to 4 players!
        </p>

        <button
          type="button"
          onClick={onStart}
          className="font-display rounded-2xl bg-[#FFE066] px-10 py-4 text-2xl font-bold tracking-wide text-[#141414] cartoon-btn hover:bg-[#FFD43B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] cursor-pointer whitespace-nowrap"
        >
          START GAME
        </button>
      </div>

      {/* Single flat control-hint line */}
      <div className="rounded-xl bg-[#141414]/85 px-5 py-2.5 text-xs font-semibold tracking-wide text-[#FFF6DF] sm:text-sm">
        WASD / Arrows Move · Mouse Aim · Click / Space Shoot · Esc Pause
      </div>
    </div>
  );
}
