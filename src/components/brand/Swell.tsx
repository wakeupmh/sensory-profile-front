import { useId } from 'react';
import type { SeaState } from '../dashboard/seaState';

/**
 * Three layers of swell, drawn as real curves (two harmonics, so no two
 * crests look stamped from the same tile), each drifting at its own speed
 * and rising and falling on its own breath. A line of foam rides the front
 * wave. The calmer the week, the longer and lower the swell.
 */

const TILE = 800; // one seamless period of every layer, in viewBox units
const H = 40;

interface Shape { amp: number; crests: [number, number, number]; pace: number }
const SHAPES: Record<SeaState, Shape> = {
  calm: { amp: 0.55, crests: [2, 3, 2], pace: 1.5 },
  steady: { amp: 1, crests: [2, 3, 3], pace: 1 },
  choppy: { amp: 1.35, crests: [3, 4, 5], pace: 0.75 },
  rough: { amp: 1.75, crests: [4, 5, 6], pace: 0.55 },
};

/** A crest line over two tiles: y falls as the swell rises. Exported for tests. */
export function swellLine(crests: number, amp: number, base: number, phase: number): Array<[number, number]> {
  const k = (2 * Math.PI * crests) / TILE;
  const pts: Array<[number, number]> = [];
  for (let x = 0; x <= TILE * 2; x += 10) {
    const y = base - amp * (0.72 * Math.sin(k * x + phase) + 0.28 * Math.sin(2 * k * x + phase * 1.7));
    pts.push([x, Math.round(y * 100) / 100]);
  }
  return pts;
}

const toPath = (pts: Array<[number, number]>, close: boolean) =>
  `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')}${close ? ` V${H} H0 Z` : ''}`;

interface SwellProps {
  sea: string;
  wave: string;
  state?: SeaState;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
}

export default function Swell({ sea, wave, state = 'steady', height = 30, className, style }: SwellProps) {
  const s = SHAPES[state];
  const grad = `swell-${useId().replace(/:/g, '')}`;
  const layers = [
    { line: swellLine(s.crests[0], 8 * s.amp, 15, 0.4), fill: wave, opacity: 0.6, dur: 34, rev: true, bob: 7 },
    { line: swellLine(s.crests[1], 7 * s.amp, 21, 2.1), fill: wave, opacity: 1, dur: 23, rev: false, bob: 5.5 },
    { line: swellLine(s.crests[2], 6 * s.amp, 28, 4.3), fill: `url(#${grad})`, opacity: 1, dur: 15, rev: false, bob: 4.2 },
  ];
  return (
    <div className={['swell', className].filter(Boolean).join(' ')} aria-hidden="true" data-sea-state={state} style={{ height, ...style }}>
      {layers.map((l, i) => (
        <div key={i} className="swell__bob" style={{ animationDuration: `${l.bob}s`, animationDelay: `${-i * 1.3}s` }}>
          <svg
            className={l.rev ? 'swell__layer swell__layer--rev' : 'swell__layer'}
            viewBox={`0 0 ${TILE * 2} ${H}`}
            preserveAspectRatio="none"
            style={{ animationDuration: `${l.dur * s.pace}s` }}
            focusable="false"
          >
            {i === 2 && (
              <defs>
                <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" style={{ stopColor: wave }} />
                  <stop offset="0.55" style={{ stopColor: sea }} />
                </linearGradient>
              </defs>
            )}
            <path d={toPath(l.line, true)} style={{ fill: l.fill, fillOpacity: l.opacity }} />
            {i === 2 && (
              <path d={toPath(l.line, false)} fill="none" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
            )}
          </svg>
        </div>
      ))}
    </div>
  );
}
