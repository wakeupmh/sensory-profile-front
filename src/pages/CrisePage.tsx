import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CalmHelpSheet from '../components/calm/CalmHelpSheet';
import { buildOneTapPayload } from '../components/logs/OneTapLogSheet';
import BreathingPanel from '../components/crise/BreathingPanel';
import CrisisDebrief from '../components/crise/CrisisDebrief';
import SafetyPanel from '../components/crise/SafetyPanel';
import StrategyDeck from '../components/crise/StrategyDeck';
import { useWakeLock } from '../components/crise/useWakeLock';
import { useAuthContext } from '../context/AuthContext';
import { useOutbox } from '../hooks/useOfflineLogQueue';
import { generateIdempotencyKey, LOG_KIND } from '../services/offlineLogQueue';
import { readCrisisChildSnapshot, saveCrisisChildSnapshot } from '../services/offline/crisisSnapshot';
import { childApi, logApi, type ChildData } from '../services/api';
import type { CreateLogPayload } from '../types/logs';
import { announceHardDay } from '../utils/hardDay';
import {
  fiveMinuteMark,
  formatTimer,
  helpedForSave,
  minutesSince,
  pastHelpedFrom,
  rankStrategies,
  splitLines,
  type CrisisLogData,
} from '../components/papeis/crise';
import '../styles/crise.css';

/** Até aqui, a lista de "o que costuma piorar" aparece inteira; acima disso, fica recolhida. */
const TRIGGERS_INLINE_MAX = 3;

type Stage = 'live' | 'saving' | 'error' | 'debrief' | 'queued' | 'done';

interface Pending {
  endedAt: number;
  idempotencyKey: string;
  payload: CreateLogPayload;
}

/**
 * Tela de crise: tela cheia, uma mão, pouca coisa para ler. "Acabou" salva na hora;
 * depois, perguntas opcionais. Nada aqui depende de animação, som ou vibração.
 */
export default function CrisePage() {
  const { t } = useTranslation();
  const { getToken, session } = useAuthContext();
  const userId = session?.user?.id ?? null;
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const { submit } = useOutbox();
  const [searchParams] = useSearchParams();

  const [children, setChildren] = useState<ChildData[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [pickedId, setPickedId] = useState(() => searchParams.get('child') ?? '');
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const [stage, setStage] = useState<Stage>('live');
  const [pending, setPending] = useState<Pending | null>(null);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);
  const [helped, setHelped] = useState<string[]>([]);
  const [helpOpen, setHelpOpen] = useState(false);
  const [breathing, setBreathing] = useState(false);
  const [triggersOpen, setTriggersOpen] = useState(false);
  const [pastHelped, setPastHelped] = useState<string[][]>([]);
  const [markLine, setMarkLine] = useState('');
  const announcedMarkRef = useRef(0);

  useWakeLock(stage === 'live' || stage === 'saving' || stage === 'error');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const list = await childApi.list(await getTokenRef.current());
        saveCrisisChildSnapshot(userId, list);
        if (!cancelled) {
          setChildren(list);
          setLoadError(false);
        }
      } catch {
        const cached = readCrisisChildSnapshot(userId);
        if (!cancelled) {
          if (cached) {
            setChildren(cached);
          } else {
            setLoadError(true);
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const child = children
    ? children.find((c) => c.id === pickedId) ?? (children.length === 1 ? children[0] : null)
    : null;
  const childId = child?.id;
  const profileText = child?.calmingStrategies;

  // Histórico: o que ajudou antes vem primeiro. Se não carregar, fica a ordem do perfil.
  useEffect(() => {
    if (!childId) return;
    let cancelled = false;
    void (async () => {
      try {
        const page = await logApi.getLogs(await getTokenRef.current(), { childId, logType: 'abc', limit: 100 });
        if (!cancelled) setPastHelped(pastHelpedFrom(Array.isArray(page?.data) ? page.data : []));
      } catch {
        // Silencioso: a ordem do perfil já serve.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [childId]);

  const lines = useMemo(() => splitLines(profileText), [profileText]);
  const ranked = useMemo(() => rankStrategies(lines, pastHelped), [lines, pastHelped]);
  // Depois do primeiro toque, a ordem fica: o histórico que chega tarde não troca o cartão.
  const [frozen, setFrozen] = useState<string[] | null>(null);
  const strategies = frozen ?? ranked;
  const triggers = useMemo(() => splitLines(child?.sensoryTriggers), [child?.sensoryTriggers]);

  // Cronômetro: para quando a crise é anotada. Só o número muda; nenhuma região viva.
  useEffect(() => {
    if (pending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  const elapsedMs = (pending ? pending.endedAt : now) - startedAt;

  // Marca de 5 em 5 minutos: a linha visível muda, e o anúncio sai uma vez por marca.
  const mark = fiveMinuteMark(elapsedMs);
  useEffect(() => {
    if (mark > announcedMarkRef.current) {
      announcedMarkRef.current = mark;
      setMarkLine(t('papeis.crise.markLine', { count: mark }));
    }
  }, [mark, t]);

  const save = async (current: Pending) => {
    setStage('saving');
    try {
      const outcome = await submit(
        LOG_KIND,
        current.payload,
        (token) => logApi.createLog(token, current.payload, { idempotencyKey: current.idempotencyKey }),
        { idempotencyKey: current.idempotencyKey },
      );
      const logId = outcome.queued ? undefined : outcome.result.id;
      announceHardDay({ logId, childId: current.payload.childId });
      if (logId) {
        setSavedLogId(logId);
        setStage('debrief');
      } else {
        setStage('queued');
      }
    } catch {
      setStage('error');
    }
  };

  const finish = () => {
    if (!child || pending || stage !== 'live') return;
    const endedAt = Date.now();
    const base = buildOneTapPayload(
      'crisis',
      child.id,
      { crisis: t('oneTapLog.crisisBehavior'), notInformed: t('oneTapLog.notInformed') },
      undefined,
      new Date(startedAt),
    );
    const helpedList = helpedForSave(helped);
    const data: CrisisLogData = {
      ...(base.data as CrisisLogData),
      durationMinutes: minutesSince(startedAt, endedAt),
    };
    if (helpedList.length > 0) data.helped = helpedList;
    const payload: CreateLogPayload = { ...base, data };
    const current: Pending = { endedAt, idempotencyKey: generateIdempotencyKey(), payload };
    setPending(current);
    void save(current);
  };

  const toggleHelped = (text: string) =>
    setHelped((current) => (current.includes(text) ? current.filter((x) => x !== text) : [...current, text]));

  const live = stage === 'live' || stage === 'saving' || stage === 'error';
  const deckVisible = stage === 'live' && strategies.length > 0;
  const triggersCollapsed = triggers.length > TRIGGERS_INLINE_MAX && !triggersOpen;
  const visibleTriggers = triggersCollapsed ? triggers.slice(0, TRIGGERS_INLINE_MAX) : triggers;

  return (
    <div className="crise-page">
      <header className="crise-top">
        <Link to="/dashboard" className="crise-link">{t('papeis.crise.exit')}</Link>
      </header>

      <main className="crise-main">
        {child && stage === 'live' && (
          <p className="crise-timer" data-testid="crise-timer">
            {formatTimer(elapsedMs)}
          </p>
        )}
        {child && stage === 'live' && mark > 0 && <p className="crise-muted crise-mark">{markLine}</p>}
        {child && <p className="sr-only" role="status" aria-live="polite">{markLine}</p>}

        {/* Depois do "Acabou", a tela para de pedir atenção e diz quanto durou. */}
        <h1 className="crise-title">{pending ? t('papeis.crise.endedTitle') : t('papeis.crise.title')}</h1>
        <p className="crise-muted crise-intro">
          {pending ? t('papeis.crise.endedIntro', { count: minutesSince(startedAt, pending.endedAt) }) : t('papeis.crise.intro')}
        </p>

        {loadError && <p className="crise-body">{t('papeis.crise.loadError')}</p>}

        {children !== null && children.length === 0 && (
          <div className="crise-stack">
            <p className="crise-body">{t('papeis.crise.noChildren')}</p>
            <Link to="/children" className="crise-btn">{t('papeis.crise.addChild')}</Link>
          </div>
        )}

        {children !== null && children.length > 1 && !child && (
          <section aria-labelledby="crise-pick-title" className="crise-stack">
            <h2 id="crise-pick-title" className="crise-h2">{t('papeis.crise.pickChild')}</h2>
            {children.map((c) => (
              <button key={c.id} type="button" className="crise-btn" onClick={() => setPickedId(c.id)}>
                {c.name}
              </button>
            ))}
          </section>
        )}

        {child && live && (
          <>
            {deckVisible ? (
              <>
                <h2 className="crise-h2">{t('papeis.crise.strategiesTitle')}</h2>
                <StrategyDeck
                  strategies={strategies}
                  helped={helped}
                  onToggleHelped={toggleHelped}
                  onInteract={() => setFrozen((f) => f ?? ranked)}
                />
              </>
            ) : strategies.length === 0 ? (
              <section aria-labelledby="crise-calm-title" className="crise-stack">
                <h2 id="crise-calm-title" className="crise-h2">{t('papeis.crise.strategiesTitle')}</h2>
                <p className="crise-body">{t('papeis.crise.emptyStrategies')}</p>
                <Link to={`/children/${encodeURIComponent(child.id)}`} className="crise-btn">
                  {t('papeis.crise.profileLink')}
                </Link>
              </section>
            ) : null}

            {triggers.length > 0 && (
              <section aria-labelledby="crise-triggers-title" className="crise-triggers">
                <h2 id="crise-triggers-title" className="crise-h3">{t('papeis.crise.triggersTitle')}</h2>
                <ul className="crise-list">
                  {visibleTriggers.map((line) => <li key={line}>{line}</li>)}
                </ul>
                {triggers.length > TRIGGERS_INLINE_MAX && (
                  <button
                    type="button"
                    className="crise-btn crise-btn--quiet"
                    aria-expanded={!triggersCollapsed}
                    onClick={() => setTriggersOpen((open) => !open)}
                  >
                    {triggersCollapsed ? t('papeis.crise.showTriggers') : t('papeis.crise.hideTriggers')}
                  </button>
                )}
              </section>
            )}

            {breathing ? (
              <BreathingPanel onClose={() => setBreathing(false)} />
            ) : (
              <button type="button" className="crise-btn" onClick={() => setBreathing(true)}>
                {t('papeis.crise.breathe')}
              </button>
            )}

            {stage === 'live' && <SafetyPanel />}

            {stage === 'error' && (
              <p role="alert" className="crise-error">{t('papeis.crise.saveError')}</p>
            )}
            {stage === 'saving' && <p className="crise-body" role="status">{t('papeis.crise.saving')}</p>}
          </>
        )}

        {child && stage === 'queued' && (
          <section className="crise-stack" role="status">
            <p className="crise-body">{t('papeis.crise.queued')}</p>
            <Link to="/dashboard" className="crise-btn">{t('papeis.crise.backHome')}</Link>
          </section>
        )}

        {child && stage === 'debrief' && pending && savedLogId && (
          <CrisisDebrief
            child={child}
            logId={savedLogId}
            savedData={pending.payload.data as CrisisLogData}
            strategies={strategies}
            helpedInitial={helped}
            notInformed={t('oneTapLog.notInformed')}
            onDone={() => setStage('done')}
          />
        )}

        {child && stage === 'done' && (
          <section className="crise-stack" role="status">
            <p className="crise-body">{t('papeis.crise.saved')}</p>
            <Link to="/logs" className="crise-btn">{t('papeis.crise.logsLink')}</Link>
            <Link to="/dashboard" className="crise-btn">{t('papeis.crise.backHome')}</Link>
          </section>
        )}
      </main>

      {child && (
        <footer className="crise-bottom">
          {stage === 'live' && (
            <button type="button" className="crise-btn crise-btn--primary" onClick={finish}>
              {t('papeis.crise.done')}
            </button>
          )}
          {stage === 'error' && pending && (
            <button type="button" className="crise-btn crise-btn--primary" onClick={() => void save(pending)}>
              {t('papeis.crise.retry')}
            </button>
          )}
          {stage === 'saving' && (
            <button type="button" className="crise-btn crise-btn--primary" disabled>
              {t('papeis.crise.saving')}
            </button>
          )}
          <button type="button" className="crise-btn" onClick={() => setHelpOpen(true)}>
            {t('papeis.crise.askHelp')}
          </button>
          <CalmHelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} childId={child.id} />
        </footer>
      )}
    </div>
  );
}
