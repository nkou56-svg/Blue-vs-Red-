import { LogOut, Music, Pause, Users, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  musicEnabled: boolean;
  isMultiplayer?: boolean;
  roomCode?: string;
  squadCount?: number;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onPauseOrLeave: () => void;
}

function CartoonHeart({ filled }: { filled: boolean }) {
  return (
    <svg
      width="34"
      height="32"
      viewBox="0 0 36 34"
      fill="none"
      aria-hidden="true"
      className={`transition-transform duration-150 ${filled ? 'scale-100' : 'scale-90 opacity-45'}`}
    >
      <path
        d="M18 30.5C18 30.5 3.5 21.6 3.5 11.4C3.5 6.8 7.1 3.2 11.6 3.2C14.3 3.2 16.7 4.6 18 6.7C19.3 4.6 21.7 3.2 24.4 3.2C28.9 3.2 32.5 6.8 32.5 11.4C32.5 21.6 18 30.5 18 30.5Z"
        fill={filled ? '#E22B2B' : '#7C4B27'}
        stroke="#141414"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {filled ? (
        <path
          d="M9.5 9.8C10.2 8.2 11.7 7.4 13.3 7.5"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M17.5 10L15 15.5L19.5 18.5L17 24"
          stroke="#141414"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export function HudOverlay({
  hud,
  muted,
  musicEnabled,
  isMultiplayer = false,
  roomCode,
  squadCount = 1,
  onToggleMute,
  onToggleMusic,
  onPauseOrLeave,
}: HudOverlayProps) {
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = Math.floor(hud.elapsedSeconds % 60);
  const timeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between px-4 py-3 sm:px-6 sm:py-4">
      {/* Top-Left: Hearts + Squad Info */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          className="flex items-center gap-2 rounded-xl bg-[#FFF6DF]/90 px-3.5 py-2 cartoon-box"
          aria-label={`Health: ${hud.hearts} of ${hud.maxHearts} hearts`}
        >
          <div className="flex items-center gap-1.5">
            {Array.from({ length: hud.maxHearts }).map((_, idx) => (
              <CartoonHeart key={idx} filled={idx < hud.hearts} />
            ))}
          </div>
          <span className="font-score text-sm font-bold text-[#141414]">
            {hud.hearts}/{hud.maxHearts}
          </span>
        </div>

        {isMultiplayer && (
          <div className="flex items-center gap-2 rounded-xl bg-[#1E6FF5] px-3.5 py-2 text-white cartoon-box">
            <Users className="h-4 w-4" />
            <span className="font-score text-xs sm:text-sm font-bold">
              {roomCode} · {squadCount}/4
            </span>
          </div>
        )}
      </div>

      {/* Top-Right: Score, Timer, Music, Mute & Pause/Leave */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <div className="flex items-center gap-3 rounded-xl bg-[#FFF6DF]/90 px-3.5 py-2 cartoon-box">
          <div className="flex flex-col items-end leading-none">
            <span className="text-[11px] font-bold tracking-wide text-[#7D3B16]">SCORE</span>
            <span className="font-score text-xl font-bold text-[#141414] sm:text-2xl">
              {hud.score}
            </span>
          </div>
          <div className="h-7 w-[2px] bg-[#141414]/20" aria-hidden="true" />
          <div className="hidden flex-col items-end leading-none sm:flex">
            <span className="text-[11px] font-bold tracking-wide text-[#7D3B16]">TIME</span>
            <span className="font-score text-lg font-bold text-[#141414]">{timeFormatted}</span>
          </div>
          {hud.bestScore > 0 && (
            <>
              <div className="hidden h-7 w-[2px] bg-[#141414]/20 md:block" aria-hidden="true" />
              <div className="hidden flex-col items-end leading-none md:flex">
                <span className="text-[11px] font-bold tracking-wide text-[#7D3B16]">BEST</span>
                <span className="font-score text-lg font-bold text-[#141414]">{hud.bestScore}</span>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleMusic}
          aria-label={musicEnabled ? 'Pause Rocker\'s High music' : 'Play Rocker\'s High music'}
          title="Rocker's High Music"
          className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl text-[#141414] cartoon-btn cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] ${
            musicEnabled && !muted ? 'bg-[#FFE066]' : 'bg-[#FFF6DF]'
          }`}
        >
          <Music className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          title={muted ? 'Unmute' : 'Mute'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF6DF] text-[#141414] cartoon-btn cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5]"
        >
          {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        <button
          type="button"
          onClick={onPauseOrLeave}
          aria-label={isMultiplayer ? 'Leave multiplayer room' : 'Pause game'}
          title={isMultiplayer ? 'Leave Room' : 'Pause (Esc)'}
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFE066] text-[#141414] cartoon-btn cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5]"
        >
          {isMultiplayer ? <LogOut className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}
