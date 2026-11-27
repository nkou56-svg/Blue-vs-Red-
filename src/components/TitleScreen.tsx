import { Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  bestScore: number;
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({ bestScore, muted, onStart, onToggleMute }: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between px-4 py-6 sm:py-10">
      {/* Top-right mute toggle */}
      <div className="flex w-full max-w-5xl items-center justify-between">
        <div className="font-score text-sm font-bold text-[#141414] bg-[#FFF6DF]/90 px-3.5 py-1.5 rounded-lg cartoon-box">
          {bestScore > 0 ? `BEST SCORE · ${bestScore}` : 'DESERT SURVIVAL'}
        </div>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF6DF] text-[#141414] cartoon-btn focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5]"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>
      </div>

      {/* Center Lockup */}
      <div className="flex flex-col items-center text-center max-w-2xl">
        {/* Character Duel Emblem */}
        <div className="mb-4 flex items-end justify-center gap-6 sm:gap-10" aria-hidden="true">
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

        <p className="mb-7 max-w-md rounded-xl bg-[#FFF6DF]/90 px-5 py-2.5 text-sm font-semibold text-[#141414] cartoon-box sm:text-base">
          Blast incoming red clones and survive the desert ambush with 3 hearts.
        </p>

        <button
          type="button"
          onClick={onStart}
          className="font-display rounded-2xl bg-[#FFE066] px-10 py-4 text-2xl font-bold tracking-wide text-[#141414] cartoon-btn hover:bg-[#FFD43B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] whitespace-nowrap"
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
