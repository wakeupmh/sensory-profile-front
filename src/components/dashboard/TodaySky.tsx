import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '../../context/AuthContext';
import { logApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { CreateLogPayload, DailyLog, MoodData } from '../../types/logs';
import { useOutbox } from '../../hooks/useOfflineLogQueue';
import { LOG_KIND } from '../../services/offlineLogQueue';
import { MOOD_EMOJI } from '../../utils/logSummary';
import { borders, colors, fonts, radii, spacing } from '../../theme/tokens';
import Swell from '../brand/Swell';
import TideScale from '../smart-forms/conversation/TideScale';
import { SKIES, STARS, cloudStyle } from '../smart-forms/conversation/SkyVoyage';
import { dayPart, greetingKey } from '../smart-forms/conversation/companion';
import { confirmTap } from '../../utils/haptics';
import { velaReply, type VelaReply } from '../../utils/velaReply';
import ReplyLine from '../speech/ReplyLine';
import { computeSeaState, seaWindowFrom } from './seaState';
import type { SeaReading } from './seaState';


const CHILD_KEY = 'vela.sky.child';
type Level = 1 | 2 | 3 | 4 | 5;
type Status = 'idle' | 'saving' | 'saved' | 'queued' | 'error';

interface Mark {
  id: string;
  level: Level;
  at: string;
  queued?: boolean;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
/** From here on the sky says "good to have you back" instead of nothing. */
const AWAY_MS = 10 * 24 * 60 * 60 * 1000;
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};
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
  const { submit, discard } = useOutbox();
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
  const [away, setAway] = useState(false);
  const [undone, setUndone] = useState(false);
  const [round, setRound] = useState(0);
  // The sea reflects the last week. It stays 'steady' until the week arrives,
  // and when the request fails.
  const [sea, setSea] = useState<SeaReading>({ state: 'steady', sampleDays: 0 });
  // The sea behind every screen (LivingSea) takes the same shape.
  useEffect(() => {
    document.documentElement.dataset.sea = sea.state;
  }, [sea.state]);
  // A semana já lida: basta para a Vela responder sem pedir de novo.
  const week = useRef<DailyLog[]>([]);
  const [reply, setReply] = useState<VelaReply | null>(null);
  const pending = useRef<{ level: Level; key: string } | null>(null);

  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
  const moodLabel = (l: Level) => `${MOOD_EMOJI[l]} ${t(`p2Logs.mood.l${l}`)}`;

  // One request for the last week (all logs): drives both the sea state and
  // today's remembered mood, avoiding a duplicate GET /api/logs on mount.
  useEffect(() => {
    if (!childId) return;
    const ctrl = new AbortController();
    week.current = [];
    setEarlier(null);
    setAway(false);
    setSea({ state: 'steady', sampleDays: 0 });
    (async () => {
      try {
        const token = await getTokenRef.current();
        const res = await logApi.getLogs(token, { childId, from: seaWindowFrom(now), limit: 200 }, ctrl.signal);
        if (ctrl.signal.aborted) return;
        const logs = res.data ?? [];
        week.current = logs;
        setSea(computeSeaState(logs, new Date()));

        const todayStartMs = new Date(startOfToday()).getTime();
        let latestMood: Mark | null = null;
        let latestMoodMs = -Infinity;
        for (const log of logs) {
          if (log.logType !== 'mood') continue;
          const ms = new Date(log.occurredAt).getTime();
          if (Number.isNaN(ms) || ms < todayStartMs || ms < latestMoodMs) continue;
          const level = (log.data as MoodData | undefined)?.level;
          if (level) {
            latestMoodMs = ms;
            latestMood = { id: log.id, level, at: log.occurredAt };
          }
        }
        setEarlier(latestMood);
        // An empty week: is this someone coming back, or a first visit?
        if (logs.length === 0) {
          const last = (await logApi.getLogs(token, { childId, limit: 1 }, ctrl.signal)).data?.[0];
          if (ctrl.signal.aborted || !last) return;
          setAway(Date.now() - new Date(last.occurredAt).getTime() > AWAY_MS);
        }
      } catch {
        /* a quiet sea and fresh question when the week cannot be read */
      }
    })();
    return () => ctrl.abort();
  }, [childId, now]);

  const save = async (level: Level, key: string) => {
    pending.current = { level, key };
    setStatus('saving');
    setUndone(false);
    const payload: CreateLogPayload = {
      childId,
      logType: 'mood',
      occurredAt: new Date().toISOString(),
      data: { level },
    };
    try {
      const outcome = await submit(
        LOG_KIND,
        payload,
        (token) => logApi.createLog(token, payload, { idempotencyKey: key }),
        { idempotencyKey: key },
      );
      if (outcome.queued) {
        setMark({ id: outcome.queued.id, level, at: outcome.queued.queuedAt, queued: true });
        setStatus('queued');
        pending.current = null;
        confirmTap();
        return;
      }
      const log = outcome.result;
      const m = { id: log.id, level, at: log.occurredAt };
      setMark(m);
      setReply(velaReply([payload], week.current));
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
    setReply(null);
    setStatus('idle');
    setUndone(true);
    setRound((r) => r + 1);
    if (target.queued) {
      discard(target.id);
      return;
    }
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
    setReply(null);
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
      style={{ borderRadius: '24px', overflow: 'hidden', marginBottom: spacing.lg, border: borders.default, background: colors.surface }}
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
          className={status === 'saved' || status === 'queued' ? 'sky-sun sky-sun--glad' : 'sky-sun'}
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
        {away && !mark && !shown && (
          <p className="sky-line" style={{ position: 'relative', margin: `${spacing.xs} 0 0`, maxWidth: '82%', fontSize: '14px', fontWeight: 500, opacity: 0.9 }}>
            {t('bottles.away')}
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
        <Swell
          sea={sky.sea}
          wave={sky.wave}
          state={sea.state}
          height={42}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}
        />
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
        <div aria-live="polite" style={{ minHeight: status === 'idle' && !undone ? 0 : 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, flexWrap: 'wrap', marginTop: status === 'idle' && !undone ? 0 : spacing.xs, fontFamily: fonts.display, fontSize: '15px' }}>
          {status === 'saving' && <span style={{ color: colors['ink-muted'] }}>{t('sky.saving')}</span>}
          {status === 'saved' && reply && <div style={{ flexBasis: '100%', textAlign: 'center' }}><ReplyLine reply={reply} /></div>}
          {status === 'saved' && mark && (
            <span className="sky-line" style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={{ fontWeight: 600 }}>{t('sky.saved', { time: time(mark.at) })}</span>
              <button type="button" onClick={undo} className="sky-link">
                {t('sky.undo')}
              </button>
              <Link to="/falar" className="sky-link">
                {t('sky.more')}
              </Link>
            </span>
          )}
          {status === 'queued' && mark && (
            <span className="sky-line" style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={{ fontWeight: 600 }}>
                {t('papeis.crise.queued', { defaultValue: t('outbox.waiting', { count: 1 }) })}
              </span>
              <button type="button" onClick={undo} className="sky-link">
                {t('sky.undo')}
              </button>
              <Link to="/falar" className="sky-link">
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
