import React from 'react';

interface InkTransitionCurtainProps {
  transitionSeq: number;
}

/**
 * Sumi-ink brush sweep curtain triggered cleanly across major scene transitions
 * (Title <-> Map <-> Combat <-> End). Uses compositor-only transform/opacity animations.
 */
export const InkTransitionCurtain: React.FC<InkTransitionCurtainProps> = ({ transitionSeq }) => {
  if (transitionSeq <= 0) return null;

  return (
    <div
      key={transitionSeq}
      data-testid="ink-transition-curtain"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      {/* Sweeping dark ink wash ribbon */}
      <div
        className="ink-curtain-sweep absolute inset-y-0 -left-1/4 w-[150%]"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(7, 8, 13, 0.94) 18%, rgba(12, 13, 20, 0.98) 52%, rgba(26, 20, 14, 0.92) 78%, transparent 100%)',
        }}
      />

      {/* Secondary warm gold dry-brush hairline */}
      <div
        className="ink-curtain-gold absolute inset-y-0 -left-1/4 w-[150%]"
        style={{
          background:
            'linear-gradient(90deg, transparent 42%, rgba(214, 158, 72, 0.34) 49%, rgba(244, 212, 136, 0.55) 50.5%, rgba(214, 158, 72, 0.18) 53%, transparent 60%)',
        }}
      />
    </div>
  );
};
