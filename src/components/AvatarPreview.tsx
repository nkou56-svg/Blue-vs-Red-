import { AvatarConfig } from '../game/types';

interface AvatarPreviewProps {
  avatar: AvatarConfig;
  size?: number;
  sad?: boolean;
  showGun?: boolean;
}

export function AvatarPreview({
  avatar,
  size = 92,
  sad = false,
  showGun = true,
}: AvatarPreviewProps) {
  const gunPalette =
    avatar.gun === 'gold'
      ? { handle: '#78350F', barrel: '#FBBF24', tip: '#FEF08A' }
      : avatar.gun === 'crimson'
        ? { handle: '#450A0A', barrel: '#DC2626', tip: '#FCA5A5' }
        : avatar.gun === 'cyber'
          ? { handle: '#1E293B', barrel: '#0EA5E9', tip: '#A5F3FC' }
          : { handle: '#3B4252', barrel: '#5B657A', tip: '#F59E0B' };

  return (
    <svg
      width={size}
      height={Math.round(size * 1.18)}
      viewBox="0 0 96 114"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="44" cy="105" rx="28" ry="6.5" fill="rgba(20,20,20,0.22)" />

      {/* Main rectangle body */}
      <rect
        x="18"
        y="28"
        width="50"
        height="72"
        rx="8"
        fill={avatar.color}
        stroke="#141414"
        strokeWidth="4"
      />
      {/* Top shine & bottom shade */}
      <path d="M21 33 C21 30 24 30 65 30 L65 38 L21 38 Z" fill="rgba(255,255,255,0.2)" />
      <rect x="20" y="88" width="46" height="9" rx="3" fill="rgba(10,20,50,0.2)" />

      {/* Eyes */}
      {sad ? (
        <>
          <path d="M25 46 L36 42" stroke="#141414" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M61 46 L50 42" stroke="#141414" strokeWidth="3.2" strokeLinecap="round" />
          <ellipse cx="33" cy="56" rx="5.2" ry="8.2" fill="#141414" />
          <ellipse cx="53" cy="56" rx="5.2" ry="8.2" fill="#141414" />
          <circle cx="31.5" cy="53" r="2" fill="#FFFFFF" />
          <circle cx="51.5" cy="53" r="2" fill="#FFFFFF" />
          <path
            d="M27 65 C24 69 24 72 27 73 C30 72 30 69 27 65 Z"
            fill="#8BD3FF"
            stroke="#141414"
            strokeWidth="1.8"
          />
        </>
      ) : avatar.eyes === 'cool' ? (
        <>
          <rect
            x="22"
            y="48"
            width="18"
            height="12"
            rx="3"
            fill="#141414"
            stroke="#141414"
            strokeWidth="2"
          />
          <rect
            x="46"
            y="48"
            width="18"
            height="12"
            rx="3"
            fill="#141414"
            stroke="#141414"
            strokeWidth="2"
          />
          <line x1="40" y1="53" x2="46" y2="53" stroke="#141414" strokeWidth="3" />
          <line x1="25" y1="51" x2="29" y2="56" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          <line x1="49" y1="51" x2="53" y2="56" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : avatar.eyes === 'happy' ? (
        <>
          <path
            d="M26 57 Q33 48 40 57"
            stroke="#141414"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M46 57 Q53 48 60 57"
            stroke="#141414"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
        </>
      ) : avatar.eyes === 'stars' ? (
        <>
          <polygon
            points="33,47 35,52 40,52 36,55 37.5,60 33,57 28.5,60 30,55 26,52 31,52"
            fill="#FFE066"
            stroke="#141414"
            strokeWidth="2"
          />
          <polygon
            points="53,47 55,52 60,52 56,55 57.5,60 53,57 48.5,60 50,55 46,52 51,52"
            fill="#FFE066"
            stroke="#141414"
            strokeWidth="2"
          />
        </>
      ) : (
        <>
          <ellipse cx="33" cy="54" rx="5.2" ry="8.4" fill="#141414" />
          <ellipse cx="53" cy="54" rx="5.2" ry="8.4" fill="#141414" />
          <circle cx="31.5" cy="51" r="2" fill="#FFFFFF" />
          <circle cx="51.5" cy="51" r="2" fill="#FFFFFF" />
          {avatar.eyes === 'fierce' && (
            <>
              <path d="M26 42 L37 46" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
              <path d="M60 42 L49 46" stroke="#141414" strokeWidth="3" strokeLinecap="round" />
            </>
          )}
        </>
      )}

      {/* Mouth */}
      {sad ? (
        <path
          d="M33 82 Q43 72 53 82"
          stroke="#141414"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
      ) : avatar.mouth === 'grin' ? (
        <path
          d="M33 74 Q43 87 53 74 Z"
          fill="#FFFFFF"
          stroke="#141414"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      ) : avatar.mouth === 'smirk' ? (
        <path
          d="M35 78 Q45 80 53 73"
          stroke="#141414"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      ) : avatar.mouth === 'open' ? (
        <ellipse cx="43" cy="77" rx="5.5" ry="5" fill="#141414" />
      ) : avatar.mouth === 'mustache' ? (
        <path
          d="M43 74 Q34 69 30 78 Q38 79 43 76 Q48 79 56 78 Q52 69 43 74 Z"
          fill="#141414"
        />
      ) : (
        <path
          d="M34 75 Q43 82 52 75"
          stroke="#141414"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Hats */}
      {avatar.hat === 'cowboy' && (
        <>
          <ellipse
            cx="43"
            cy="28"
            rx="34"
            ry="6"
            fill="#B86228"
            stroke="#141414"
            strokeWidth="3.2"
          />
          <path
            d="M27 28 L31 11 Q43 7 55 11 L59 28 Z"
            fill="#D47B38"
            stroke="#141414"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <rect x="29" y="23" width="28" height="4.5" fill="#FFE066" />
        </>
      )}
      {avatar.hat === 'crown' && (
        <>
          <path
            d="M26 29 L24 11 L35 19 L43 7 L51 19 L62 11 L60 29 Z"
            fill="#FFE066"
            stroke="#141414"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <circle cx="43" cy="22" r="3" fill="#E22B2B" />
        </>
      )}
      {avatar.hat === 'bandana' && (
        <>
          <rect
            x="17"
            y="31"
            width="52"
            height="11"
            rx="4"
            fill="#E22B2B"
            stroke="#141414"
            strokeWidth="3"
          />
          <path
            d="M17 36 L6 31 L9 40 Z"
            fill="#E22B2B"
            stroke="#141414"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </>
      )}
      {avatar.hat === 'spikes' && (
        <path
          d="M24 29 L27 12 L37 22 L43 6 L50 21 L59 11 L62 29 Z"
          fill="#FFE066"
          stroke="#141414"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      )}
      {avatar.hat === 'headphones' && (
        <>
          <path
            d="M16 40 A27 25 0 0 1 70 40"
            stroke="#141414"
            strokeWidth="5.5"
            fill="none"
          />
          <path
            d="M16 40 A27 25 0 0 1 70 40"
            stroke="#FFE066"
            strokeWidth="2.5"
            fill="none"
          />
          <rect
            x="10"
            y="41"
            width="10"
            height="19"
            rx="4"
            fill="#E22B2B"
            stroke="#141414"
            strokeWidth="3"
          />
          <rect
            x="66"
            y="41"
            width="10"
            height="19"
            rx="4"
            fill="#E22B2B"
            stroke="#141414"
            strokeWidth="3"
          />
        </>
      )}

      {/* Gun */}
      {showGun && (
        <>
          <rect
            x="62"
            y="69"
            width="9"
            height="13"
            rx="2"
            fill={gunPalette.handle}
            stroke="#141414"
            strokeWidth="3"
          />
          <rect
            x="60"
            y="60"
            width="27"
            height="12"
            rx="3"
            fill={gunPalette.barrel}
            stroke="#141414"
            strokeWidth="3.2"
          />
          <rect x="79" y="62" width="5" height="8" fill={gunPalette.tip} />
        </>
      )}
    </svg>
  );
}
