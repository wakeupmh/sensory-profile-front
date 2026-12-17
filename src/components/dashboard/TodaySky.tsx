import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { logApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { MoodData } from '../../types/logs';
import { MOOD_EMOJI } from '../../utils/logSummary';
import { colors, fonts, radii, spacing } from '../../theme/tokens';
import TideScale from '../smart-forms/conversation/TideScale';
import { SKIES, STARS, cloudStyle } from '../smart-forms/conversation/SkyVoyage';
import { dayPart, greetingKey } from '../smart-forms/conversation/companion';
import { confirmTap } from '../../utils/haptics';
import { computeSeaState, seaWindowFrom } from './seaState';
import type { SeaReading, SeaState } from './seaState';

const CHILD_KEY = 'vela.sky.child';
type Level = 1 | 2 | 3 | 4 | 5;
type Status = 'idle' | 'saving' | 'saved' | 'error';

interface Mark {
  id: string;
  level: Level;
  at: string;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};
/**
 * The sea's shape per state, drawn as a repeating tile. Calm is a long, low
 * swell; rough is short, taller waves. `drift` is the one-way loop in seconds.
 */
const SEA_SHAPES: Record<SeaState, { w: number; h: number; d: string; drift: number }> = {
  calm: { w: 120, h: 10, d: 'M0 5 Q30 2 60 5 T120 5 V10 H0 Z', drift: 40 },
  steady: { w: 40, h: 8, d: 'M0 4 Q10 0 20 4 T40 4 V8 H0 Z', drift: 30 },
  choppy: { w: 28, h: 10, d: 'M0 5 Q7 1 14 5 T28 5 V10 H0 Z', drift: 24 },
  rough: { w: 20, h: 10, d: 'M0 6 Q5 0 10 6 T20 6 V10 H0 Z', drift: 20 },
};
const seaTile = (color: string, shape: (typeof SEA_SHAPES)[SeaState]) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='${shape.w}' height='${shape.h}' viewBox='0 0 ${shape.w} ${shape.h}'><path d='${shape.d}' fill='${color}'/></svg>`,
  )}")`;

const newKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

/**
 * The home's first moment: the sky at the caregiver's own hour and one
 * question, answered with one gesture. Dragging the sail to "calm" saves a
 * mood log right away; undo is one tap and asks for nothing. `quiet` (night
 * tone) asks a shorter question about the day.
 */
const TodaySky: React.FC<{ childrenList: ChildData[]; quiet?: boolean }> = ({ childrenList, quiet = false }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const now = useMemo(() => new Date(), []);
  const part = dayPart(now);
  const sky = SKIES[part];
  const dark = part === 'dusk' || part === 'night';
  const ink = dark ? '#FFFFFF' : '#0A0A1A';

  const [childId, setChildId] = useState(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(CHILD_KEY) : null;
    return childrenList.find((c) => c.id === saved)?.id ?? childrenList[0]?.id ?? '';
  });
  const child = childrenList.find((c) => c.id === childId) ?? childrenList[0];
  const name = child ? firstName(child.name) : '';

  const [status, setStatus] = useState<Status>('idle');
  const [mark, setMark] = useState<Mark | null>(null);
  const [earlier, setEarlier] = useState<Mark | null>(null);
  const [undone, setUndone] = useState(false);
  const [round, setRound] = useState(0);
  // The sea reflects the last week. It stays 'steady' until the week arrives,
  // and when the request fails.
  const [sea, setSea] = useState<SeaReading>({ state: 'steady', sampleDays: 0 });
  // The sea behind every screen (LivingSea) takes the same shape.
  useEffect(() => {
    document.documentElement.dataset.sea = sea.state;
  }, [sea.state]);
  const pending = useRef<{ level: Level; key: string } | null>(null);

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const moodLabel = (l: Level) => `${MOOD_EMOJI[l]} ${t(`p2Logs.mood.l${l}`)}`;

  // What was already noted today, so the sky remembers.
  useEffect(() => {
    if (!childId) return;
    const ctrl = new AbortController();
    setEarlier(null);
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await logApi.getLogs(token, { childId, logType: 'mood', from: startOfToday(), limit: 1 });
        const last = res.data?.[0];
        const level = (last?.data as MoodData | undefined)?.level;
        if (!ctrl.signal.aborted && last && level) setEarlier({ id: last.id, level, at: last.occurredAt });
      } catch {
        /* the question still works without the memory */
      }
    })();
    return () => ctrl.abort();
  }, [childId]);

  // The sea: one request for the last week (all logs; only mood and ABC count).
  useEffect(() => {
    if (!childId) return;
    const ctrl = new AbortController();
    setSea({ state: 'steady', sampleDays: 0 });
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await logApi.getLogs(token, { childId, from: seaWindowFrom(now), limit: 200 }, ctrl.signal);
        if (!ctrl.signal.aborted) setSea(computeSeaState(res.data ?? [], new Date()));
      } catch {
        /* a quiet sea when the week cannot be read */
      }
    })();
    return () => ctrl.abort();
  }, [childId, now]);

  const save = async (level: Level, key: string) => {
    pending.current = { level, key };
    setStatus('saving');
    setUndone(false);
    try {
      const token = await getTokenRef.current();
      const log = await logApi.createLog(
        token,
        { childId, logType: 'mood', occurredAt: new Date().toISOString(), data: { level } },
        { idempotencyKey: key },
      );
      const m = { id: log.id, level, at: log.occurredAt };
      setMark(m);
      setStatus('saved');
      pending.current = null;
      confirmTap();
    } catch {
      setStatus('error');
    }
  };

  const undo = async () => {
    if (!mark) return;
    const target = mark;
    setMark(null);
    setStatus('idle');
    setUndone(true);
    setRound((r) => r + 1);
    try {
      const token = await getTokenRef.current();
      await logApi.deleteLog(token, target.id);
    } catch {
      // Could not take it back: show it as saved again rather than pretend.
      setMark(target);
      setStatus('saved');
      setUndone(false);
    }
  };

  const pickChild = (id: string) => {
    if (id === childId) return;
    setChildId(id);
    localStorage.setItem(CHILD_KEY, id);
    setMark(null);
    setStatus('idle');
    setUndone(false);
    setRound((r) => r + 1);
  };

  const options = ([1, 2, 3, 4, 5] as const).map((l) => ({ value: String(l), label: moodLabel(l), level: l }));
  const calmness = mark ? (mark.level - 1) / 4 : 0.5;
  const shown = mark ? null : earlier;

  if (!child) return null;

  return (
    <section
      aria-labelledby="today-sky-ask"
      className="sky-rise"
      style={{ borderRadius: '24px', overflow: 'hidden', marginBottom: spacing.lg, border: `2px solid ${colors.ink}`, background: colors.surface }}
    >
      {/* The sky at this hour. */}
      <div style={{ position: 'relative', padding: `${spacing.lg} ${spacing.lg} 44px`, background: sky.sky, color: ink, minHeight: 168 }}>
        {part === 'night' &&
          STARS.map(([x, y], i) => (
            <span
              key={i}
              className="vs-star"
              aria-hidden="true"
              style={{ position: 'absolute', left: `${x}%`, top: `${y * 0.8}%`, width: 3, height: 3, borderRadius: '50%', background: '#FFF', animationDelay: `${(i % 5) * 0.6}s` }}
            />
          ))}
        <span
          aria-hidden="true"
          className={status === 'saved' ? 'sky-sun sky-sun--glad' : 'sky-sun'}
          style={{ position: 'absolute', right: '9%', top: part === 'day' ? 22 : 44, width: 34, height: 34, borderRadius: '50%', background: sky.sun, boxShadow: `0 0 0 10px ${sky.glow}, 0 0 36px 14px ${sky.glow}` }}
        />
        {part !== 'night' && (
          <>
            {/* Clouds thin out as the answer gets calmer. */}
            <span className="vs-cloud" aria-hidden="true" style={{ ...cloudStyle(30, 46, 1.1), opacity: 1 - calmness * 0.8, transition: 'opacity 1.2s ease' }} />
            <span className="vs-cloud vs-cloud--slow" aria-hidden="true" style={{ ...cloudStyle(78, 66, 0.8), opacity: 1 - calmness * 0.9, transition: 'opacity 1.2s ease' }} />
          </>
        )}
        <p style={{ position: 'relative', margin: 0, fontFamily: fonts.display, fontSize: '15px', fontWeight: 600, opacity: 0.85 }}>
          {t(`sky.greet.${greetingKey(now)}`)}
        </p>
        <h1 id="today-sky-ask" style={{ position: 'relative', margin: `${spacing.xxs} 0 0`, maxWidth: '78%', fontFamily: fonts.serif, fontSize: '30px', lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.01em' }}>
          {t(quiet ? 'sky.askNight' : 'sky.ask', { name })}
        </h1>
        {shown && (
          <p key={shown.id} className="sky-line" style={{ position: 'relative', margin: `${spacing.xs} 0 0`, fontSize: '14px', fontWeight: 500, opacity: 0.9 }}>
            {t('sky.earlier', { time: time(shown.at), mood: moodLabel(shown.level) })}
          </p>
        )}
        {childrenList.length > 1 && (
          <div role="group" aria-label={t('sky.whichChild')} style={{ position: 'relative', display: 'flex', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.sm }}>
            {childrenList.map((c) => {
              const on = c.id === childId;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickChild(c.id)}
                  className="press-in"
                  style={{
                    minHeight: 36,
                    padding: '6px 14px',
                    borderRadius: radii.pill,
                    border: `2px solid ${ink}`,
                    background: on ? ink : 'transparent',
                    color: on ? (dark ? '#0A0A1A' : '#FFFFFF') : ink,
                    fontFamily: fonts.display,
                    fontWeight: 600,
                    fontSize: '14px',
                    cursor: 'pointer',
                  }}
                >
                  {firstName(c.name)}
                </button>
              );
            })}
          </div>
        )}
        {/* The sea meets the answer below. */}
        <div aria-hidden="true" data-sea-state={sea.state} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 18, background: sky.sea }}>
          <div
            className="vs-sea"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: -(SEA_SHAPES[sea.state].h - 1),
              height: SEA_SHAPES[sea.state].h,
              backgroundImage: seaTile(sky.sea, SEA_SHAPES[sea.state]),
              backgroundRepeat: 'repeat-x',
              ['--sea-tile' as string]: `${SEA_SHAPES[sea.state].w}px`,
              ['--sea-drift' as string]: `${SEA_SHAPES[sea.state].drift}s`,
            }}
          />
        </div>
        {/* The sea's state, for screen readers only: nothing is drawn as a label. */}
        <span className="sr-only">{t('sky.sea.label', { state: t(`sky.sea.${sea.state}`) })}</span>
      </div>

      <div style={{ padding: `${spacing.md} ${spacing.md} ${spacing.xs}` }}>
        <TideScale
          key={`${childId}-${round}`}
          options={options}
          questionLabel={t('sky.scaleLabel', { name })}
          hint={t('sky.hint')}
          waves="calming"
          onAnswer={(value) => save(Number(value) as Level, newKey())}
        />
        <div aria-live="polite" style={{ minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, flexWrap: 'wrap', marginTop: spacing.xs, fontFamily: fonts.display, fontSize: '15px' }}>
          {status === 'saving' && <span style={{ color: colors['ink-muted'] }}>{t('sky.saving')}</span>}
          {status === 'saved' && mark && (
            <span className="sky-line" style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={{ fontWeight: 600 }}>{t('sky.saved', { time: time(mark.at) })}</span>
              <button type="button" onClick={undo} className="sky-link">
                {t('sky.undo')}
              </button>
              <Link to="/logs" className="sky-link">
                {t('sky.more')}
              </Link>
            </span>
          )}
          {status === 'error' && (
            <span role="alert" style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm }}>
              <span style={{ color: colors.error, fontWeight: 600 }}>{t('sky.error')}</span>
              <button
                type="button"
                className="sky-link"
                onClick={() => pending.current && save(pending.current.level, pending.current.key)}
              >
                {t('sky.retry')}
              </button>
            </span>
          )}
          {status === 'idle' && undone && <span className="sky-line" style={{ color: colors['ink-muted'] }}>{t('sky.undone')}</span>}
        </div>
      </div>
    </section>
  );
};

export default TodaySky;
