import React, { useEffect, useState } from 'react';
import { colors } from '../../theme/tokens';

interface GoalVoyageProps {
  /** 0–100, or null when there is nothing to place the boat on yet. */
  percent: number | null;
  arrived?: boolean;
  /** Taller scene for the goal's own page. */
  large?: boolean;
  /** Each entry, oldest first, as 0–100: small marks along the route. */
  marks?: number[];
}

/**
 * A goal as a short crossing: a dotted route from the buoy where it
 * started to the island with the flag. The boat sits where the latest
 * entry left it and sails there when the page opens.
 */
const GoalVoyage: React.FC<GoalVoyageProps> = ({ percent, arrived = false, large = false, marks = [] }) => {
  const target = arrived ? 100 : percent ?? 0;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(id);
  }, [target]);

  const h = large ? 96 : 64;
  const seaY = h - 18;
  const left = 6;
  const right = 86;
  const x = (p: number) => left + ((right - left) * p) / 100;

  return (
    <div aria-hidden="true" style={{ position: 'relative', pointerEvents: 'none', height: h, borderRadius: 14, overflow: 'hidden', background: colors['accent-soft'] }}>
      <svg width="100%" height={h} viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0 }}>
        <rect x="0" y={seaY} width="100" height={h - seaY} fill={colors.accent} opacity="0.55" />
        <line x1={x(0)} y1={seaY - 2} x2={x(100)} y2={seaY - 2} stroke={colors.ink} strokeWidth="1.2" strokeDasharray="1.5 2.5" vectorEffect="non-scaling-stroke" opacity="0.45" />
      </svg>
      {/* start buoy */}
      <span style={{ position: 'absolute', left: `${x(0)}%`, bottom: 14, width: 8, height: 12, marginLeft: -4, borderRadius: 3, background: '#FF7A59', border: `1.5px solid ${colors.ink}` }} />
      {/* entries along the way */}
      {marks.map((m, i) => (
        <span key={i} style={{ position: 'absolute', left: `${x(m)}%`, bottom: 15, width: 5, height: 5, marginLeft: -2.5, borderRadius: '50%', background: colors.ink, opacity: 0.35 }} />
      ))}
      {/* the island and its flag */}
      <span style={{ position: 'absolute', right: '3%', bottom: 10, width: large ? 54 : 40, height: large ? 18 : 14, borderRadius: '50% 50% 0 0', background: '#E9C46A', border: `1.5px solid ${colors.ink}` }} />
      <svg width="22" height="30" viewBox="0 0 22 30" style={{ position: 'absolute', right: large ? '6.5%' : '5.5%', bottom: large ? 26 : 22 }}>
        <path d="M3 2 V30" stroke={colors.ink} strokeWidth="2" />
        <path className={arrived ? 'goal-flag goal-flag--up' : 'goal-flag'} d="M4 3 H20 L15 8 L20 13 H4 Z" fill={arrived ? '#FF7A59' : colors.surface} stroke={colors.ink} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      {/* the boat */}
      <span
        className="goal-boat"
        style={{
          position: 'absolute',
          left: `${x(Math.min(shown, 92))}%`,
          bottom: 12,
          width: large ? 34 : 26,
          marginLeft: large ? -17 : -13,
          opacity: percent == null && !arrived ? 0.55 : 1,
        }}
      >
        <span className="vs-boat" style={{ display: 'block' }}>
          <svg width="100%" viewBox="0 0 32 34">
            <path d="M17 2 L17 24 L29 24 Z" fill={colors.surface} stroke={colors.ink} strokeWidth="1.2" />
            <path d="M15 7 L15 24 L5 24 Z" fill={colors.surface} stroke={colors.ink} strokeWidth="1.2" />
            <path d="M16 1 V26" stroke={colors.ink} strokeWidth="1.5" />
            <path d="M3 26 H30 L26 32 H7 Z" fill={colors.ink} />
          </svg>
        </span>
      </span>
    </div>
  );
};

export default GoalVoyage;
