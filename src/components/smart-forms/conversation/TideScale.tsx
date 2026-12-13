import React, { useCallback, useEffect, useRef, useState } from 'react';
import { colors, fonts, radii, spacing } from '../../../theme/tokens';

export interface TideOption {
  value: string;
  label: string;
  level: number;
}

interface TideScaleProps {
  /** Rated options, ordered from rare (left) to frequent (right). */
  options: TideOption[];
  value?: string | null;
  questionLabel: string;
  /** Short hint under the horizon, e.g. "Arraste a vela ou toque". */
  hint: string;
  onAnswer: (value: string, label: string) => void;
  /** 'rising' (default): waves grow with the level. 'calming': the sea settles as the level rises (e.g. agitated → calm). */
  waves?: 'rising' | 'calming';
  /** Let the answer be changed after it settles (forms with a Save button). Default: one answer, then locked. */
  reselectable?: boolean;
}

const SETTLE_MS = 360;
const STIFFNESS = 0.18;
const DAMPING = 0.72;

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  (Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    document.documentElement.dataset.reducedMotion === 'true');

const tick = () => {
  try {
    navigator.vibrate?.(6);
  } catch {
    /* haptics are optional */
  }
};

/**
 * A frequency scale answered with one gesture: the sail rides the horizon
 * from "rarely" to "almost always", waves growing with intensity. The sail
 * follows the finger on a spring, ticks at each stop and settles where it
 * is released. Every stop is also a plain button, so tapping and keyboards
 * work exactly like the chips elsewhere.
 */
const TideScale: React.FC<TideScaleProps> = ({ options, value, questionLabel, hint, onAnswer, waves = 'rising', reselectable = false }) => {
  const n = options.length;
  const initial = Math.max(0, options.findIndex((o) => o.value === value));
  const [preview, setPreview] = useState<number | null>(value ? initial : null);
  const [chosen, setChosen] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const sailRef = useRef<HTMLSpanElement>(null);
  const pos = useRef({ x: value ? initial / (n - 1) : 0.5, v: 0, target: value ? initial / (n - 1) : 0.5 });
  const raf = useRef<number | null>(null);
  const dragging = useRef(false);
  const lastStop = useRef<number | null>(value ? initial : null);
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const paint = useCallback(() => {
    const el = sailRef.current;
    if (!el) return;
    const { x, v } = pos.current;
    // Lean into the motion a little, like a sail catching wind.
    el.style.left = `${x * 100}%`;
    el.style.transform = `translate(-50%, 0) rotate(${Math.max(-14, Math.min(14, v * 900))}deg)`;
  }, []);

  const run = useCallback(() => {
    if (raf.current != null) return;
    const step = () => {
      const p = pos.current;
      if (!dragging.current) {
        const force = (p.target - p.x) * STIFFNESS;
        p.v = (p.v + force) * DAMPING;
        p.x += p.v;
      }
      paint();
      if (dragging.current || Math.abs(p.v) > 0.0004 || Math.abs(p.target - p.x) > 0.0004) {
        raf.current = requestAnimationFrame(step);
      } else {
        p.x = p.target;
        p.v = 0;
        paint();
        raf.current = null;
      }
    };
    raf.current = requestAnimationFrame(step);
  }, [paint]);

  const moveTo = useCallback(
    (i: number) => {
      pos.current.target = n > 1 ? i / (n - 1) : 0.5;
      if (reducedMotion()) {
        pos.current.x = pos.current.target;
        pos.current.v = 0;
        paint();
      } else run();
    },
    [n, paint, run],
  );

  useEffect(() => {
    paint();
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
      if (commitTimer.current) clearTimeout(commitTimer.current);
    };
  }, [paint]);

  const locked = chosen != null && !reselectable;
  const commit = (i: number) => {
    if (locked) return;
    if (commitTimer.current) clearTimeout(commitTimer.current);
    setChosen(i);
    setPreview(i);
    moveTo(i);
    tick();
    commitTimer.current = setTimeout(() => onAnswer(options[i].value, options[i].label), reducedMotion() ? 0 : SETTLE_MS);
  };

  const fractionAt = (clientX: number) => {
    const r = trackRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return pos.current.x;
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  };
  const nearest = (f: number) => Math.round(f * (n - 1));

  const onPointerDown = (e: React.PointerEvent) => {
    if (locked || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragging.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const f = fractionAt(e.clientX);
    const p = pos.current;
    p.v = (f - p.x) * 0.15;
    p.x = f;
    run();
    const i = nearest(f);
    setPreview(i);
    lastStop.current = i;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const f = fractionAt(e.clientX);
    const p = pos.current;
    p.v = f - p.x;
    p.x = f;
    const i = nearest(f);
    if (i !== lastStop.current) {
      lastStop.current = i;
      setPreview(i);
      tick();
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    commit(nearest(fractionAt(e.clientX)));
  };

  const shown = preview != null ? options[preview] : null;
  const maxLevel = Math.max(...options.map((o) => o.level));
  const minLevel = Math.min(...options.map((o) => o.level));
  const waveFor = (level: number) => {
    const span = Math.max(1, maxLevel - minLevel);
    const f = waves === 'calming' ? (maxLevel - level) / span : level / maxLevel;
    return 6 + f * 22;
  };

  return (
    <div style={{ width: '100%', display: 'grid', gap: spacing.xs }}>
      {/* The live answer, large: what the sail is pointing at right now. */}
      <div
        aria-hidden="true"
        style={{
          minHeight: '32px',
          textAlign: 'center',
          fontFamily: fonts.display,
          fontSize: shown ? '22px' : '16px',
          fontWeight: shown ? 700 : 500,
          color: shown ? colors.ink : colors['ink-muted'],
          transition: 'color 0.2s ease',
        }}
      >
        <span key={shown?.value ?? 'none'} className="tide-label">
          {shown ? shown.label : hint}
        </span>
      </div>

      <div
        ref={trackRef}
        role="radiogroup"
        aria-label={questionLabel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ position: 'relative', height: '112px', margin: '0 22px', touchAction: 'none', userSelect: 'none' }}
      >
        {/* horizon */}
        <span
          aria-hidden="true"
          style={{ position: 'absolute', left: '-22px', right: '-22px', top: '74px', height: '3px', borderRadius: radii.pill, background: colors.accent, opacity: 0.35 }}
        />
        {/* the sail */}
        <span
          ref={sailRef}
          aria-hidden="true"
          className={chosen != null ? 'tide-sail tide-sail--set' : 'tide-sail'}
          style={{ position: 'absolute', top: '22px', left: '50%', width: 40, height: 50, pointerEvents: 'none', transformOrigin: '50% 90%' }}
        >
          <svg width="40" height="50" viewBox="0 0 40 50">
            <path d="M21 3 L21 36 L37 36 Z" fill={colors.accent} />
            <path d="M18 10 L18 36 L5 36 Z" fill={colors.accent} opacity="0.65" />
            <path d="M19.5 2 V39" stroke={colors.ink} strokeWidth="2" />
            <path d="M3 39 H38 L33 47 H8 Z" fill={colors.ink} />
          </svg>
        </span>
        {options.map((o, i) => {
          const selected = chosen === i || (chosen == null && value === o.value);
          const wave = waveFor(o.level);
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={o.label}
              // Pointer taps and drags are handled by the horizon; this click is the keyboard path.
              onClick={(e) => {
                if (e.detail === 0) commit(i);
              }}
              onFocus={() => {
                if (!locked) {
                  setPreview(i);
                  moveTo(i);
                }
              }}
              style={{
                position: 'absolute',
                left: `${n > 1 ? (i / (n - 1)) * 100 : 50}%`,
                top: '52px',
                width: '48px',
                height: '48px',
                transform: 'translateX(-50%)',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
              }}
            >
              {/* A wave that grows with how often: more water, more frequent. */}
              <span
                aria-hidden="true"
                className="tide-wave"
                style={{
                  width: `${wave}px`,
                  height: `${wave}px`,
                  borderRadius: '50%',
                  background: preview === i ? colors.accent : colors['accent-soft'],
                  border: `2px solid ${colors.accent}`,
                  transition: 'background-color 0.18s ease, transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1)',
                  transform: preview === i ? 'scale(1.18)' : 'scale(1)',
                  animationDelay: `${i * 60}ms`,
                }}
              />
            </button>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: colors['ink-muted'], fontFamily: fonts.body, padding: '0 4px' }}
      >
        <span>{options[0]?.label}</span>
        <span>{options[n - 1]?.label}</span>
      </div>
    </div>
  );
};

export default TideScale;
