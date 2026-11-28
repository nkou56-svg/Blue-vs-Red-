interface PauseModalProps {
  isMultiplayer?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onBackToLobby: () => void;
}

export function PauseModal({
  isMultiplayer = false,
  onResume,
  onRestart,
  onBackToLobby,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#141414]/45 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl bg-[#FFF6DF] p-7 text-center cartoon-box">
        <h2 id="pause-title" className="font-display text-4xl font-bold text-[#141414]">
          PAUSED
        </h2>
        <div className="flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="font-display w-full rounded-xl bg-[#FFE066] px-6 py-3 text-xl font-bold text-[#141414] cartoon-btn hover:bg-[#FFD43B] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] cursor-pointer"
          >
            RESUME
          </button>
          {!isMultiplayer && (
            <button
              type="button"
              onClick={onRestart}
              className="font-display w-full rounded-xl bg-[#FFFFFF] px-6 py-3 text-lg font-bold text-[#141414] cartoon-btn hover:bg-[#F3E8CC] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1E6FF5] cursor-pointer"
            >
              RESTART
            </button>
          )}
          <button
            type="button"
            onClick={onBackToLobby}
            className="font-display w-full rounded-xl bg-[#1E6FF5] px-6 py-3 text-lg font-bold text-white cartoon-btn hover:bg-[#175DD4] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE066] cursor-pointer"
          >
            BACK TO LOBBY
          </button>
        </div>
      </div>
    </div>
  );
}
