import type React from 'react';

interface AuraMote {
  id: string;
  top: string;
  left: string;
  size: number;
  tint: 'amethyst' | 'violet' | 'indigo';
  duration: number;
  floatDelay: number;
  minOpacity: number;
  maxOpacity: number;
  driftX: number;
  driftY: number;
}

// 6 sparse, ultra-subtle lavender-violet micro-glints near the purple aura periphery
const AURA_MOTES: readonly AuraMote[] = [
  { id: 'dp-mote-1', top: '12%', left: '72%', size: 2.8, tint: 'amethyst', duration: 13.0, floatDelay: -2.2, minOpacity: 0.12, maxOpacity: 0.28, driftX: 8, driftY: -13 },
  { id: 'dp-mote-2', top: '16%', left: '34%', size: 2.4, tint: 'violet', duration: 14.5, floatDelay: -5.4, minOpacity: 0.1, maxOpacity: 0.24, driftX: -7, driftY: -11 },
  { id: 'dp-mote-3', top: '23%', left: '54%', size: 2.2, tint: 'indigo', duration: 13.6, floatDelay: -1.8, minOpacity: 0.1, maxOpacity: 0.22, driftX: 6, driftY: -10 },
  { id: 'dp-mote-4', top: '34%', left: '84%', size: 3.0, tint: 'amethyst', duration: 12.4, floatDelay: -4.1, minOpacity: 0.12, maxOpacity: 0.26, driftX: -7, driftY: -12 },
  { id: 'dp-mote-5', top: '76%', left: '16%', size: 2.6, tint: 'violet', duration: 14.2, floatDelay: -3.5, minOpacity: 0.1, maxOpacity: 0.24, driftX: 7, driftY: -11 },
  { id: 'dp-mote-6', top: '84%', left: '78%', size: 2.4, tint: 'indigo', duration: 15.0, floatDelay: -6.8, minOpacity: 0.1, maxOpacity: 0.22, driftX: -6, driftY: -10 },
];

const MOTE_PALETTES: Record<AuraMote['tint'], { bg: string; glow: string }> = {
  amethyst: {
    bg: 'radial-gradient(circle, rgba(233,213,255,0.95) 0%, rgba(168,85,247,0.48) 65%, transparent 100%)',
    glow: '0 0 8px rgba(168, 85, 247, 0.42)',
  },
  violet: {
    bg: 'radial-gradient(circle, rgba(221,214,254,0.95) 0%, rgba(139,92,246,0.45) 65%, transparent 100%)',
    glow: '0 0 8px rgba(139, 92, 246, 0.4)',
  },
  indigo: {
    bg: 'radial-gradient(circle, rgba(199,210,254,0.95) 0%, rgba(124,58,237,0.42) 65%, transparent 100%)',
    glow: '0 0 8px rgba(124, 58, 237, 0.36)',
  },
};

export const DarkProBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
    >
      <style>{`
        @keyframes dp-fade-in {
          0% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }

        @keyframes dp-aura-primary {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(1);
            opacity: 0.84;
          }
          50% {
            transform: translate3d(34px, 16px, 0) scale(1.07);
            opacity: 1;
          }
        }

        @keyframes dp-aura-secondary {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(1.02);
            opacity: 0.78;
          }
          50% {
            transform: translate3d(-28px, -18px, 0) scale(0.95);
            opacity: 0.96;
          }
        }

        @keyframes dp-aura-drift {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(0.98);
            opacity: 0.72;
          }
          50% {
            transform: translate3d(24px, -14px, 0) scale(1.05);
            opacity: 0.92;
          }
        }

        @keyframes dp-aura-veil {
          0%, 100% {
            transform: translate3d(-12px, 0px, 0) scale(0.96);
            opacity: 0.55;
          }
          50% {
            transform: translate3d(16px, 10px, 0) scale(1.06);
            opacity: 0.85;
          }
        }

        @keyframes dp-mote-float {
          0%, 100% {
            transform: translate3d(0px, 0px, 0) scale(0.9);
            opacity: var(--dp-mote-min, 0.1);
          }
          50% {
            transform: translate3d(var(--dp-dx, 7px), var(--dp-dy, -11px), 0) scale(1.1);
            opacity: var(--dp-mote-max, 0.25);
          }
        }

        .dp-stage {
          opacity: 0;
          animation: dp-fade-in 0.75s ease-out forwards;
        }

        .dp-aura-primary {
          animation: dp-aura-primary 16s ease-in-out infinite;
          will-change: transform, opacity;
        }

        .dp-aura-secondary {
          animation: dp-aura-secondary 19s ease-in-out infinite;
          will-change: transform, opacity;
        }

        .dp-aura-drift {
          animation: dp-aura-drift 17s ease-in-out infinite;
          will-change: transform, opacity;
        }

        .dp-aura-veil {
          animation: dp-aura-veil 14s ease-in-out infinite;
          will-change: transform, opacity;
        }

        .dp-mote {
          animation-name: dp-mote-float;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
          will-change: transform, opacity;
        }

        @media (prefers-reduced-motion: reduce) {
          .dp-stage,
          .dp-aura-primary,
          .dp-aura-secondary,
          .dp-aura-drift,
          .dp-aura-veil,
          .dp-mote {
            animation: none !important;
            transition: none !important;
          }

          .dp-stage {
            opacity: 1 !important;
          }

          .dp-aura-primary,
          .dp-aura-secondary,
          .dp-aura-drift,
          .dp-aura-veil {
            opacity: 0.8 !important;
            transform: none !important;
          }

          .dp-mote {
            opacity: 0.16 !important;
            transform: none !important;
          }
        }
      `}</style>

      <div className="absolute inset-0 dp-stage">
        {/* Primary dreamy purple aura behind upper toolbar & frosted Liquid Glass controls */}
        <div
          className="absolute -top-[18%] left-[6%] w-[72vw] h-[52vh] rounded-full dp-aura-primary"
          style={{
            background:
              'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(139, 92, 246, 0.13) 0%, rgba(168, 85, 247, 0.075) 42%, rgba(124, 58, 237, 0.03) 72%, transparent 100%)',
            filter: 'blur(64px)',
          }}
        />

        {/* Dedicated left-sidebar amethyst-violet aura so frosted sidebar glass buttons catch soft purple depth */}
        <div
          className="absolute top-[18%] -left-[8%] w-[34vw] h-[64vh] rounded-full dp-aura-secondary"
          style={{
            background:
              'radial-gradient(ellipse 64% 64% at 48% 50%, rgba(139, 92, 246, 0.12) 0%, rgba(168, 85, 247, 0.065) 46%, rgba(124, 58, 237, 0.02) 76%, transparent 100%)',
            filter: 'blur(68px)',
          }}
        />

        {/* Secondary royal-amethyst halo framing upper-right & content edge */}
        <div
          className="absolute top-[2%] -right-[12%] w-[46vw] h-[62vh] rounded-full dp-aura-secondary"
          style={{
            background:
              'radial-gradient(ellipse 64% 66% at 52% 48%, rgba(124, 58, 237, 0.11) 0%, rgba(168, 85, 247, 0.055) 48%, rgba(99, 102, 241, 0.025) 76%, transparent 100%)',
            filter: 'blur(72px)',
          }}
        />

        {/* Soft lower-left violet counter-glow */}
        <div
          className="absolute -bottom-[16%] -left-[8%] w-[46vw] h-[44vh] rounded-full dp-aura-drift"
          style={{
            background:
              'radial-gradient(ellipse 66% 62% at 46% 54%, rgba(139, 92, 246, 0.085) 0%, rgba(168, 85, 247, 0.045) 48%, rgba(99, 102, 241, 0.02) 78%, transparent 100%)',
            filter: 'blur(68px)',
          }}
        />

        {/* Subtle breathing central-upper violet veil for liquid glass refraction */}
        <div
          className="absolute top-[16%] left-[26%] w-[48vw] h-[36vh] rounded-full dp-aura-veil"
          style={{
            background:
              'radial-gradient(ellipse 70% 60% at 50% 50%, rgba(168, 85, 247, 0.045) 0%, rgba(139, 92, 246, 0.022) 55%, transparent 100%)',
            filter: 'blur(78px)',
          }}
        />

        {/* Ultra-subtle matte obsidian grain (0.02) */}
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter
              id="darkpro-obsidian-grain"
              x="0%"
              y="0%"
              width="100%"
              height="100%"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.78"
                numOctaves="3"
                seed="21"
                stitchTiles="stitch"
              />
              <feColorMatrix type="saturate" values="0" />
            </filter>
          </defs>
          <rect
            width="1920"
            height="1080"
            filter="url(#darkpro-obsidian-grain)"
            opacity="0.02"
          />
        </svg>

        {/* Sparse subtle amethyst-violet micro-glints */}
        {AURA_MOTES.map((mote) => {
          const palette = MOTE_PALETTES[mote.tint];
          return (
            <span
              key={mote.id}
              className="absolute rounded-full dp-mote"
              style={
                {
                  top: mote.top,
                  left: mote.left,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  background: palette.bg,
                  boxShadow: palette.glow,
                  animationDuration: `${mote.duration}s`,
                  animationDelay: `${mote.floatDelay}s`,
                  '--dp-dx': `${mote.driftX}px`,
                  '--dp-dy': `${mote.driftY}px`,
                  '--dp-mote-min': `${mote.minOpacity}`,
                  '--dp-mote-max': `${mote.maxOpacity}`,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>
    </div>
  );
};

export default DarkProBackdrop;
