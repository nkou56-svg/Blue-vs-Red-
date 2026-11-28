interface GameOverScreenProps {
  score: number;
  bestScore: number;
  kills: number;
  elapsedSeconds: number;
  isMultiplayer?: boolean;
  onRestart: () => void;
  onLeaveMultiplayer?: () => void;
}

function SadBlueCharacter() {
  return (
    <svg
      width="116"
      height="136"
      viewBox="0 0 116 136"
      fill="none"
      aria-label="Sad Blue character"
      className="shrink-0"
    >
      {/* Ground shadow */}
      <ellipse cx="58" cy="126" rx="38" ry="8" fill="rgba(20,20,20,0.24)" />
      {/* Large Blue Rectangle Body */}
      <rect
        x="20"
        y="16"
        width="76"
        height="104"
        rx="10"
        fill="#1E6FF5"
        stroke="#141414"
        strokeWidth="4.5"
      />
      {/* Highlight & shadow bands */}
      <path d="M24 23 C24 20 27 19 92 19 L92 28 L24 28 Z" fill="rgba(255,255,255,0.18)" />
      <rect x="23" y="106" width="70" height="11" rx="4" fill="rgba(10,38,110,0.24)" />

      {/* Drooping sad eyebrows */}
      <path
        d="M32 45 L46 39"
        stroke="#141414"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M84 45 L70 39"
        stroke="#141414"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Black oval eyes */}
      <ellipse cx="43" cy="58" rx="7" ry="11" fill="#141414" />
      <ellipse cx="73" cy="58" rx="7" ry="11" fill="#141414" />
      {/* Teary eye shines */}
      <circle cx="40.5" cy="53.5" r="2.6" fill="#FFFFFF" />
      <circle cx="70.5" cy="53.5" r="2.6" fill="#FFFFFF" />
      {/* Little cartoon tear drop */}
      <path
        d="M36 69 C33 74 33 78 36 79 C39 78 39 74 36 69 Z"
        fill="#8BD3FF"
        stroke="#141414"
        strokeWidth="2"
      />

      {/* Sad frown mouth */}
      <path
        d="M44 92 Q58 80 72 92"
        stroke="#141414"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function TauntingRedCharacter({
  variant,
}: {
  variant: 'left' | 'right';
}) {
  const isLeft = variant === 'left';
  return (
    <svg
      width="88"
      height="112"
      viewBox="0 0 88 112"
      fill="none"
      aria-label="Red enemy character"
      className={`shrink-0 ${isLeft ? '-rotate-3' : 'rotate-3'}`}
    >
      <ellipse cx="44" cy="103" rx="28" ry="6.5" fill="rgba(20,20,20,0.22)" />
      <rect
        x="15"
        y="16"
        width="58"
        height="82"
        rx="9"
        fill="#E22B2B"
        stroke="#141414"
        strokeWidth="4"
      />
      <rect x="18" y="84" width="52" height="11" rx="4" fill="rgba(110,10,10,0.25)" />

      {/* Mischievous / smug brows */}
      <path
        d={isLeft ? 'M24 34 L38 39' : 'M25 38 L38 33'}
        stroke="#141414"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d={isLeft ? 'M64 38 L50 33' : 'M64 34 L50 39'}
        stroke="#141414"
        strokeWidth="3.2"
        strokeLinecap="round"
      />

      {/* Black oval eyes looking inward toward Sad Blue */}
      <ellipse cx={isLeft ? 34 : 31} cy="48" rx="5.5" ry="9" fill="#141414" />
      <ellipse cx={isLeft ? 57 : 54} cy="48" rx="5.5" ry="9" fill="#141414" />
      <circle cx={isLeft ? 32.5 : 29.5} cy="44.5" r="2" fill="#FFFFFF" />
      <circle cx={isLeft ? 55.5 : 52.5} cy="44.5" r="2" fill="#FFFFFF" />

      {/* Smug toothy grin */}
      <path
        d="M29 70 Q44 82 59 70 Z"
        fill="#FFFFFF"
        stroke="#141414"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GameOverScreen({
  score,
  bestScore,
  kills,
  elapsedSeconds,
  isMultiplayer = false,
  onRestart,
  onLeaveMultiplayer,
}: GameOverScreenProps) {
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeFormatted = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col items-center justify-evenly overflow-y-auto bg-[#141414]/45 px-4 py-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-over-title"
    >
      {/* Large GAME OVER title across the top */}
      <div className="text-center shrink-0">
        <h1
          id="game-over-title"
          className="font-display text-5xl font-bold tracking-wider text-[#F03838] cartoon-outline-lg sm:text-6xl md:text-7xl leading-none"
        >
          GAME OVER
        </h1>
      </div>

      {/* Center Scene: Red characters on either side of Sad Blue + Score Card + Start Button */}
      <div className="flex flex-col items-center gap-3 sm:gap-4 my-2 shrink-0">
        <div className="flex items-end justify-center gap-3 sm:gap-7 scale-90 sm:scale-100 origin-bottom">
          <TauntingRedCharacter variant="left" />
          <SadBlueCharacter />
          <TauntingRedCharacter variant="right" />
        </div>

        {/* Final Score & High Score Display */}
        <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-[#FFF6DF] px-7 py-3 cartoon-box">
          <div className="flex items-center justify-center gap-6 sm:gap-8">
            <div className="text-center">
              <div className="text-xs font-bold tracking-wide text-[#7D3B16]">SCORE</div>
              <div className="font-score text-3xl font-bold text-[#141414] sm:text-4xl">
                {score}
              </div>
            </div>
            <div className="h-10 w-[2.5px] bg-[#141414]/20" aria-hidden="true" />
            <div className="text-center">
              <div className="text-xs font-bold tracking-wide text-[#7D3B16]">HIGH SCORE</div>
              <div className="font-score text-3xl font-bold text-[#1E6FF5] sm:text-4xl">
                {bestScore}
              </div>
            </div>
          </div>

          <div className="h-[2px] w-full bg-[#141414]/15" aria-hidden="true" />

          <div className="flex items-center justify-center gap-6 text-xs font-bold tracking-wide text-[#7D3B16]">
            <span>
              CLONES <strong className="font-score text-sm text-[#141414]">{kills}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              SURVIVED <strong className="font-score text-sm text-[#141414]">{timeFormatted}</strong>
            </span>
          </div>
        </div>

        {/* Clear cartoon button to go right back into the game */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="font-display cursor-pointer rounded-2xl bg-[#1E6FF5] px-8 py-3 text-xl font-bold tracking-wide text-[#FFFFFF] cartoon-btn hover:bg-[#175DD4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE066] whitespace-nowrap"
          >
            BACK TO GAME
          </button>
          {isMultiplayer && onLeaveMultiplayer && (
            <button
              type="button"
              onClick={onLeaveMultiplayer}
              className="font-display cursor-pointer rounded-2xl bg-[#FFF6DF] px-6 py-3 text-lg font-bold tracking-wide text-[#141414] cartoon-btn hover:bg-[#F3E8CC] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE066] whitespace-nowrap"
            >
              LEAVE ROOM
            </button>
          )}
        </div>
      </div>

      {/* Gun-shaped Start Button near the bottom */}
      <div className="flex flex-col items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onRestart}
          aria-label="Start game"
          className="gun-restart-btn group relative cursor-pointer rounded-2xl p-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE066]"
        >
          <svg
            width="230"
            height="100"
            viewBox="0 0 280 124"
            fill="none"
            className="drop-shadow-[0_6px_0_#141414]"
          >
            {/* Trigger */}
            <path
              d="M96 66 C94 78 100 84 106 84"
              stroke="#141414"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Trigger guard */}
            <path
              d="M78 64 L78 82 Q78 92 92 92 L114 92 L114 64"
              stroke="#141414"
              strokeWidth="5.5"
              fill="none"
              strokeLinejoin="round"
            />
            {/* Grip / Handle */}
            <path
              d="M36 62 L78 62 L66 112 Q64 118 56 118 L24 118 Q17 118 19 110 Z"
              fill="#B86228"
              stroke="#141414"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            {/* Grip highlight */}
            <path
              d="M36 72 L52 72 L44 108 L29 108 Z"
              fill="#D47B38"
            />
            {/* Main Gun Barrel / Receiver */}
            <path
              d="M22 22 Q16 22 16 30 L16 58 Q16 66 24 66 L246 66 Q254 66 254 58 L254 30 Q254 22 246 22 L192 22 L184 14 L54 14 L46 22 Z"
              fill="#FFE066"
              stroke="#141414"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            {/* Top barrel sheen */}
            <path
              d="M58 21 L180 21"
              stroke="#FFF6C4"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Muzzle tip */}
            <rect
              x="254"
              y="28"
              width="14"
              height="30"
              rx="4"
              fill="#F03838"
              stroke="#141414"
              strokeWidth="4.5"
            />
            {/* Label inside the gun */}
            <text
              x="136"
              y="51"
              textAnchor="middle"
              fill="#141414"
              fontFamily="Fredoka, sans-serif"
              fontWeight="700"
              fontSize="28"
              letterSpacing="2.5"
            >
              START
            </text>
          </svg>
        </button>
        <span className="text-xs font-bold tracking-wide text-[#FFF6DF]">
          CLICK A BUTTON OR PRESS ENTER TO PLAY
        </span>
      </div>
    </div>
  );
}
