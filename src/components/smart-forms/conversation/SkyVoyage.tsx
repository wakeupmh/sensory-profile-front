import React from 'react';
import type { DayPart } from './companion';

interface SkyVoyageProps {
  /** 0–100: how far the boat has sailed. */
  progress: number;
  dayPart: DayPart;
  label: string;
  /** Hop when a milestone is reached. */
  celebrating?: boolean;
}

export const SKIES: Record<DayPart, { sky: string; sea: string; wave: string; sun: string; glow: string }> = {
  dawn: { sky: 'linear-gradient(180deg, #F6C6B8 0%, #FBE3C4 55%, #D3EAF0 100%)', sea: '#7CC3CF', wave: '#A6DAE2', sun: '#FFB86B', glow: 'rgba(255,184,107,0.45)' },
  day: { sky: 'linear-gradient(180deg, #7FCBEF 0%, #BFE6F7 60%, #E4F6FB 100%)', sea: '#3FA9C2', wave: '#7CCBDC', sun: '#FFD45C', glow: 'rgba(255,212,92,0.5)' },
  dusk: { sky: 'linear-gradient(180deg, #5E4E9C 0%, #C9779A 50%, #F6B27C 100%)', sea: '#4D5F99', wave: '#7484BB', sun: '#FF9466', glow: 'rgba(255,148,102,0.5)' },
  night: { sky: 'linear-gradient(180deg, #0C1634 0%, #1C2757 70%, #2B3772 100%)', sea: '#16234B', wave: '#2C3C73', sun: '#F3F0DC', glow: 'rgba(243,240,220,0.35)' },
};

export const STARS = [
  [8, 18], [17, 40], [26, 12], [38, 30], [47, 10], [58, 36], [66, 16], [77, 28], [86, 9], [93, 34],
] as const;

export const waveSvg = (color: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='8' viewBox='0 0 40 8'><path d='M0 4 Q10 0 20 4 T40 4 V8 H0 Z' fill='${color}'/></svg>`,
  )}")`;

/**
 * The form as a short voyage: a sky that follows the caregiver's own clock,
 * a sun (or moon) that climbs with progress and Vela's boat sailing toward
 * the finish. It doubles as the progress bar.
 */
const SkyVoyage: React.FC<SkyVoyageProps> = ({ progress, dayPart, label, celebrating }) => {
  const p = Math.max(0, Math.min(100, progress));
  const c = SKIES[dayPart];
  const arc = Math.sin((Math.PI * Math.min(100, 8 + p * 0.84)) / 100);
  const boatLeft = 4 + p * 0.84;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p)}
      aria-label={label}
      className={`vs-sky vs-sky--${dayPart}`}
      style={{ position: 'relative', height: '92px', borderRadius: '18px', overflow: 'hidden', background: c.sky, transition: 'background 1.2s ease' }}
    >
      {dayPart === 'night' &&
        STARS.map(([x, y], i) => (
          <span
            key={i}
            className="vs-star"
            aria-hidden="true"
            style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: 3, height: 3, borderRadius: '50%', background: '#FFF', animationDelay: `${(i % 5) * 0.6}s` }}
          />
        ))}
      {/* sun / moon */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: `calc(${8 + p * 0.84}% - 13px)`,
          top: `${58 - arc * 44}px`,
          width: 26,
          height: 26,
          borderRadius: '50%',
          background: c.sun,
          boxShadow: `0 0 0 8px ${c.glow}, 0 0 28px 10px ${c.glow}`,
          transition: 'left 0.8s ease, top 0.8s ease',
        }}
      />
      {/* clouds */}
      {dayPart !== 'night' && (
        <>
          <span className="vs-cloud" aria-hidden="true" style={cloudStyle(14, 22, 1)} />
          <span className="vs-cloud vs-cloud--slow" aria-hidden="true" style={cloudStyle(30, 62, 0.75)} />
        </>
      )}
      {/* sea */}
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '24px', background: c.sea }}>
        <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: '-7px', height: '8px', backgroundImage: waveSvg(c.sea), backgroundRepeat: 'repeat-x' }} />
        <div className="vs-wave vs-wave--back" style={{ position: 'absolute', left: 0, right: 0, top: '5px', height: '8px', backgroundImage: waveSvg(c.wave), backgroundRepeat: 'repeat-x', opacity: 0.7 }} />
      </div>
      {/* finish buoy */}
      <span aria-hidden="true" style={{ position: 'absolute', right: '3%', bottom: '18px', width: 6, height: 16, borderRadius: 3, background: '#FF7A59' }} />
      {/* boat */}
      <span
        aria-hidden="true"
        className={celebrating ? 'vs-boat vs-boat--hop' : 'vs-boat'}
        style={{ position: 'absolute', left: `calc(${boatLeft}% - 16px)`, bottom: '10px', width: 32, height: 34, transition: 'left 0.9s cubic-bezier(0.3, 0.9, 0.3, 1)' }}
      >
        <svg width="32" height="34" viewBox="0 0 32 34">
          <path d="M17 2 L17 24 L29 24 Z" fill="#FFFFFF" />
          <path d="M15 7 L15 24 L5 24 Z" fill="#FFFFFF" opacity="0.8" />
          <path d="M16 1 V26" stroke="#0A0A1A" strokeWidth="1.5" />
          <path d="M3 26 H30 L26 32 H7 Z" fill="#0A0A1A" />
        </svg>
      </span>
    </div>
  );
};

export const cloudStyle = (top: number, left: number, scale: number): React.CSSProperties => ({
  position: 'absolute',
  top: `${top}px`,
  left: `${left}%`,
  width: `${46 * scale}px`,
  height: `${14 * scale}px`,
  borderRadius: '999px',
  background: 'rgba(255,255,255,0.85)',
  boxShadow: `${12 * scale}px -${6 * scale}px 0 ${2 * scale}px rgba(255,255,255,0.85)`,
});

export default SkyVoyage;
