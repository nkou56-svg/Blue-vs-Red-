import { Check, Copy, Globe, LogIn, LogOut, Users, X } from 'lucide-react';
import { useState } from 'react';
import { MP_MAX_PLAYERS, MpRoomSnapshot, RoomSummary } from '../game/multiplayerTypes';
import { DEFAULT_AVATAR } from '../game/types';
import { AvatarPreview } from './AvatarPreview';

interface MultiplayerModalProps {
  authReady: boolean;
  userSignedIn: boolean;
  userEmail: string | null;
  authBusy: boolean;
  busyAction: boolean;
  connectionError: string | null;
  playerId: string | null;
  playerName: string;
  onChangeName: (name: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  rooms: RoomSummary[];
  currentRoom: MpRoomSnapshot | null;
  roomError: string | null;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onStartMatch: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  authReady,
  userSignedIn,
  userEmail,
  authBusy,
  busyAction,
  connectionError,
  playerId,
  playerName,
  onChangeName,
  onSignIn,
  onSignOut,
  rooms,
  currentRoom,
  roomError,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartMatch,
  onClose,
}: MultiplayerModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const isHost = Boolean(currentRoom && playerId && currentRoom.hostId === playerId);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#141414]/55 px-4 py-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mp-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl bg-[#FFF6DF] p-5 sm:p-6 cartoon-box">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E6FF5] text-white border-[3px] border-[#141414]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 id="mp-modal-title" className="font-display text-2xl font-bold text-[#141414] leading-tight">
                ONLINE MULTIPLAYER
              </h2>
              <p className="text-xs font-bold text-[#7D3B16]">
                PLAY ONLINE WITH FRIENDS · MAX {MP_MAX_PLAYERS} PLAYERS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#141414] cartoon-btn cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {connectionError && (
          <div className="rounded-xl border-[3px] border-[#141414] bg-[#FFE4E4] px-4 py-3 text-sm font-bold text-[#991B1B]">
            {connectionError}
          </div>
        )}

        {roomError && userSignedIn && (
          <div className="rounded-xl border-[3px] border-[#141414] bg-[#FFE4E4] px-4 py-2.5 text-sm font-bold text-[#991B1B]">
            {roomError}
          </div>
        )}

        {!authReady ? (
          <div className="rounded-xl border-[3px] border-[#141414] bg-white px-4 py-6 text-center text-sm font-bold text-[#7D3B16]">
            Connecting to online lobby...
          </div>
        ) : !userSignedIn ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl border-[3px] border-[#141414] bg-white px-5 py-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFE066] text-[#141414] border-[3px] border-[#141414]">
              <Globe className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-[#141414]">
                JOIN ONLINE ROOMS
              </h3>
              <p className="mt-1 text-xs font-bold text-[#7D3B16]">
                Sign in with Google to create rooms, invite friends with a code, and play together online anywhere!
              </p>
            </div>
            {roomError && (
              <div className="w-full rounded-xl border-[2.5px] border-[#141414] bg-[#FFE4E4] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]">
                {roomError}
              </div>
            )}
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignIn}
              className="font-display flex items-center gap-2 rounded-xl bg-[#1E6FF5] px-6 py-3 text-lg font-bold text-white cartoon-btn hover:bg-[#175DD4] disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="h-5 w-5" />
              <span>{authBusy ? 'SIGNING IN...' : 'SIGN IN WITH GOOGLE'}</span>
            </button>
          </div>
        ) : currentRoom ? (
          /* Lobby View when inside a room */
          <div className="flex flex-col gap-4">
            {/* Room Code Bar */}
            <div className="flex items-center justify-between rounded-xl border-[3px] border-[#141414] bg-white px-4 py-3">
              <div>
                <div className="text-[11px] font-bold tracking-wide text-[#7D3B16]">ROOM CODE</div>
                <div className="font-score text-2xl font-bold tracking-widest text-[#1E6FF5]">
                  {currentRoom.code}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="flex items-center gap-1.5 rounded-xl bg-[#FFE066] px-3.5 py-2 text-xs font-bold text-[#141414] cartoon-btn cursor-pointer"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'COPIED' : 'COPY CODE'}
              </button>
            </div>

            {/* 4 Player Slots */}
            <div className="grid grid-cols-2 gap-2.5">
              {Array.from({ length: MP_MAX_PLAYERS }).map((_, slotIdx) => {
                const player = currentRoom.players[slotIdx];
                if (!player) {
                  return (
                    <div
                      key={slotIdx}
                      className="flex h-16 items-center justify-center rounded-xl border-[2.5px] border-dashed border-[#141414]/35 bg-[#FFFBF0] text-xs font-bold text-[#7D3B16]/70"
                    >
                      OPEN SLOT {slotIdx + 1}
                    </div>
                  );
                }
                const isMe = player.id === playerId;
                const slotIsHost = player.id === currentRoom.hostId;
                return (
                  <div
                    key={player.id}
                    className="flex h-16 items-center gap-2.5 rounded-xl border-[3px] border-[#141414] bg-white px-3"
                  >
                    <AvatarPreview
                      avatar={player.avatar ?? { ...DEFAULT_AVATAR, color: player.color }}
                      size={32}
                      showGun={false}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-[#141414]">
                        {player.name}
                      </div>
                      <div className="text-[11px] font-bold text-[#7D3B16]">
                        {isMe ? 'YOU' : `P${slotIdx + 1}`}
                        {slotIsHost ? ' · HOST' : ''}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="font-display rounded-xl bg-white px-5 py-3 text-base font-bold text-[#141414] cartoon-btn cursor-pointer whitespace-nowrap"
              >
                LEAVE
              </button>
              {isHost ? (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={onStartMatch}
                  className="font-display flex-1 rounded-xl bg-[#FFE066] px-6 py-3 text-xl font-bold text-[#141414] cartoon-btn hover:bg-[#FFD43B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  START GAME ({currentRoom.players.length}/{MP_MAX_PLAYERS})
                </button>
              ) : (
                <div className="font-display flex-1 rounded-xl border-[3px] border-[#141414] bg-white px-4 py-3 text-center text-sm font-bold text-[#7D3B16]">
                  WAITING FOR HOST TO START... ({currentRoom.players.length}/{MP_MAX_PLAYERS})
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Browse / Join / Create View */
          <div className="flex flex-col gap-4">
            {/* Signed-in strip */}
            <div className="flex items-center justify-between rounded-xl border-[2.5px] border-[#141414] bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#14532D]">
              <span className="truncate">
                ONLINE · {userEmail || 'Signed in'}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#141414] border-2 border-[#141414] cursor-pointer hover:bg-[#FFF6DF]"
              >
                <LogOut className="h-3 w-3" />
                SIGN OUT
              </button>
            </div>

            {/* Player Name */}
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold tracking-wide text-[#7D3B16]">YOUR NAME</span>
              <input
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="Player name"
                className="rounded-xl border-[3px] border-[#141414] bg-white px-3.5 py-2.5 text-sm font-bold text-[#141414] focus:outline-none focus:ring-4 focus:ring-[#1E6FF5]"
              />
            </label>

            {/* Create Room or Join by Code */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={busyAction}
                onClick={onCreateRoom}
                className="font-display flex-1 rounded-xl bg-[#FFE066] px-5 py-3 text-lg font-bold text-[#141414] cartoon-btn hover:bg-[#FFD43B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {busyAction ? 'CREATING...' : 'CREATE ROOM'}
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim() && !busyAction) {
                    onJoinRoom(joinCode.trim().toUpperCase());
                  }
                }}
                className="flex flex-1 gap-2"
              >
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  aria-label="Room code"
                  className="font-score w-28 flex-1 rounded-xl border-[3px] border-[#141414] bg-white px-3 py-2 text-center text-base font-bold uppercase text-[#141414] focus:outline-none focus:ring-4 focus:ring-[#1E6FF5]"
                />
                <button
                  type="submit"
                  disabled={busyAction || !joinCode.trim()}
                  className="font-display rounded-xl bg-[#1E6FF5] px-5 py-2.5 text-base font-bold text-white cartoon-btn hover:bg-[#175DD4] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  JOIN
                </button>
              </form>
            </div>

            {/* Active Public Rooms */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-bold tracking-wide text-[#7D3B16]">
                <span>JOIN PLAYERS ({rooms.length} ROOMS)</span>
                <span>MAX 4 PLAYERS</span>
              </div>

              {rooms.length === 0 ? (
                <div className="rounded-xl border-[2.5px] border-dashed border-[#141414]/30 bg-white/70 px-4 py-5 text-center text-sm font-bold text-[#7D3B16]">
                  No rooms open yet — click CREATE ROOM so others can join!
                </div>
              ) : (
                <div className="flex max-h-48 flex-col gap-2 overflow-y-auto pr-0.5">
                  {rooms.map((rm) => {
                    const isFull = rm.playerCount >= rm.maxPlayers;
                    return (
                      <div
                        key={rm.code}
                        className="flex items-center justify-between rounded-xl border-[3px] border-[#141414] bg-white px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-score text-base font-bold text-[#1E6FF5]">
                              {rm.code}
                            </span>
                            <span className="text-sm font-bold text-[#141414]">
                              · {rm.hostName}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-[#7D3B16]">
                            {rm.playerCount}/{rm.maxPlayers} Players · {rm.status === 'PLAYING' ? 'In Game' : 'Lobby'}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={busyAction || isFull}
                          onClick={() => onJoinRoom(rm.code)}
                          className="font-display rounded-xl bg-[#1E6FF5] px-4 py-2 text-sm font-bold text-white cartoon-btn hover:bg-[#175DD4] disabled:bg-slate-300 disabled:text-slate-600 cursor-pointer whitespace-nowrap"
                        >
                          {isFull ? 'FULL' : 'JOIN'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
