import { memo, type CSSProperties } from 'react';

/** Fixed positions and staggered motion keep the field stable across beat updates. */
export const LightDust = memo(function LightDust({ count = 42 }: { count?: number }) {
  return (
    <div className="light-dust" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{
          left: (i * 61.8 + 2) % 100 + '%',
          top: (i * i * 19 + i * 3 + 8) % 101 + '%',
          '--drift': (i % 2 ? -1 : 1) * (9 + i * 7 % 27) + 'px',
          animationDuration: (5 + i * 13 % 8) + 's',
          animationDelay: -(i * 3.34 % 12) + 's',
        } as CSSProperties} />
      ))}
    </div>
  );
});
