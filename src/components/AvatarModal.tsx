import { RotateCcw, Shuffle, X } from 'lucide-react';
import {
  AVATAR_COLORS,
  AvatarConfig,
  AvatarEyes,
  AvatarGun,
  AvatarHat,
  AvatarMouth,
  DEFAULT_AVATAR,
} from '../game/types';
import { AvatarPreview } from './AvatarPreview';

interface AvatarModalProps {
  avatar: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
  onClose: () => void;
}

const HATS: { id: AvatarHat; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'cowboy', label: 'Cowboy' },
  { id: 'spikes', label: 'Rockstar' },
  { id: 'crown', label: 'Crown' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'headphones', label: 'Headphones' },
];

const EYES: { id: AvatarEyes; label: string }[] = [
  { id: 'oval', label: 'Classic' },
  { id: 'fierce', label: 'Fierce' },
  { id: 'cool', label: 'Shades' },
  { id: 'happy', label: 'Happy' },
  { id: 'stars', label: 'Star Eyes' },
];

const MOUTHS: { id: AvatarMouth; label: string }[] = [
  { id: 'smile', label: 'Smile' },
  { id: 'grin', label: 'Grin' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'open', label: 'Whoa' },
  { id: 'mustache', label: 'Mustache' },
];

const GUNS: { id: AvatarGun; label: string; dot: string }[] = [
  { id: 'classic', label: 'Classic', dot: '#5B657A' },
  { id: 'gold', label: 'Gold', dot: '#FBBF24' },
  { id: 'crimson', label: 'Crimson', dot: '#DC2626' },
  { id: 'cyber', label: 'Cyber', dot: '#0EA5E9' },
];

export function AvatarModal({ avatar, onChange, onClose }: AvatarModalProps) {
  const randomize = () => {
    const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
    onChange({
      color: pick(AVATAR_COLORS).value,
      hat: pick(HATS).id,
      eyes: pick(EYES).id,
      mouth: pick(MOUTHS).id,
      gun: pick(GUNS).id,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#141414]/55 px-4 py-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col gap-4 overflow-y-auto rounded-2xl bg-[#FFF6DF] p-5 sm:p-6 cartoon-box">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2
              id="avatar-modal-title"
              className="font-display text-2xl font-bold text-[#141414] leading-tight"
            >
              CUSTOM AVATAR
            </h2>
            <p className="text-xs font-bold text-[#7D3B16]">
              YOUR STYLE SHOWS IN SOLO &amp; MULTIPLAYER FOR EVERYONE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom avatar"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#141414] cartoon-btn cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr]">
          {/* Live Character Preview */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border-[3px] border-[#141414] bg-[#FCE7A2] p-4">
            <div className="flex flex-1 items-center justify-center py-2">
              <AvatarPreview avatar={avatar} size={118} />
            </div>

            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={randomize}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFE066] px-3 py-2 text-xs font-bold text-[#141414] cartoon-btn cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                RANDOM
              </button>
              <button
                type="button"
                onClick={() => onChange(DEFAULT_AVATAR)}
                aria-label="Reset avatar to default"
                title="Reset"
                className="flex items-center justify-center rounded-xl bg-white px-2.5 py-2 text-xs font-bold text-[#141414] cartoon-btn cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Customization Pickers */}
          <div className="flex flex-col gap-3.5">
            {/* Color Swatches */}
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wide text-[#7D3B16]">COLOR</div>
              <div className="flex flex-wrap gap-2">
                {AVATAR_COLORS.map((c) => {
                  const active = avatar.color === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => onChange({ ...avatar, color: c.value })}
                      title={c.name}
                      aria-label={c.name}
                      className={`h-9 w-9 rounded-xl border-[3px] border-[#141414] cursor-pointer transition-transform ${
                        active ? 'scale-110 ring-4 ring-[#141414]/25' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Hat */}
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wide text-[#7D3B16]">HAT</div>
              <div className="flex flex-wrap gap-1.5">
                {HATS.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onChange({ ...avatar, hat: h.id })}
                    className={`rounded-xl border-[2.5px] border-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      avatar.hat === h.id
                        ? 'bg-[#FFE066] text-[#141414]'
                        : 'bg-white text-[#141414] hover:bg-[#FFF0C4]'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Eyes */}
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wide text-[#7D3B16]">EYES</div>
              <div className="flex flex-wrap gap-1.5">
                {EYES.map((ey) => (
                  <button
                    key={ey.id}
                    type="button"
                    onClick={() => onChange({ ...avatar, eyes: ey.id })}
                    className={`rounded-xl border-[2.5px] border-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      avatar.eyes === ey.id
                        ? 'bg-[#FFE066] text-[#141414]'
                        : 'bg-white text-[#141414] hover:bg-[#FFF0C4]'
                    }`}
                  >
                    {ey.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Mouth */}
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wide text-[#7D3B16]">MOUTH</div>
              <div className="flex flex-wrap gap-1.5">
                {MOUTHS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChange({ ...avatar, mouth: m.id })}
                    className={`rounded-xl border-[2.5px] border-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      avatar.mouth === m.id
                        ? 'bg-[#FFE066] text-[#141414]'
                        : 'bg-white text-[#141414] hover:bg-[#FFF0C4]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Blaster */}
            <div>
              <div className="mb-1.5 text-xs font-bold tracking-wide text-[#7D3B16]">BLASTER</div>
              <div className="flex flex-wrap gap-1.5">
                {GUNS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChange({ ...avatar, gun: g.id })}
                    className={`flex items-center gap-1.5 rounded-xl border-[2.5px] border-[#141414] px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      avatar.gun === g.id
                        ? 'bg-[#FFE066] text-[#141414]'
                        : 'bg-white text-[#141414] hover:bg-[#FFF0C4]'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-[#141414]"
                      style={{ backgroundColor: g.dot }}
                    />
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="font-display rounded-xl bg-[#1E6FF5] px-8 py-2.5 text-lg font-bold text-white cartoon-btn hover:bg-[#175DD4] cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
