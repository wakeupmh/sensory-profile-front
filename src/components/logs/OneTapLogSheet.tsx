import { useEffect, useState } from 'react';
import { announceHardDay } from '../../utils/hardDay';
import { confirmTap } from '../../utils/haptics';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import GumroadModal from '../design-system/GumroadModal';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { logApi } from '../../services/api';
import { useOutbox } from '../../hooks/useOfflineLogQueue';
import { LOG_KIND } from '../../services/offlineLogQueue';
import type { CreateLogPayload, DailyLog, LogData, LogType, MoodData } from '../../types/logs';
import { logSummary } from '../../utils/logSummary';

/** Onde a última criança escolhida no registro rápido fica lembrada. */
export const ONE_TAP_CHILD_KEY = 'vela.quicklog.childId';

export type OneTapKind = 'crisis' | 'sleep' | 'mood' | 'food' | 'toileting';

const KINDS: { kind: OneTapKind; emoji: string }[] = [
  { kind: 'crisis', emoji: '🌩️' },
  { kind: 'sleep', emoji: '🌙' },
  { kind: 'mood', emoji: '😊' },
  { kind: 'food', emoji: '🍽️' },
  { kind: 'toileting', emoji: '🚿' },
];

const MOOD_LEVELS: { level: MoodData['level']; emoji: string }[] = [
  { level: 1, emoji: '😣' },
  { level: 2, emoji: '😕' },
  { level: 3, emoji: '😐' },
  { level: 4, emoji: '🙂' },
  { level: 5, emoji: '😄' },
];

/**
 * Traduz um toque num registro de verdade, nos tipos que a LogsPage e os
 * relatórios já entendem. Crise vira um ABC (o backend exige os três campos;
 * o comportamento fica "Crise" e o resto "não informado" até o cuidador
 * completar em "Adicionar detalhes").
 */
export function buildOneTapPayload(
  kind: OneTapKind,
  childId: string,
  labels: { crisis: string; notInformed: string },
  moodLevel?: MoodData['level'],
  now: Date = new Date(),
): CreateLogPayload {
  let logType: LogType;
  let data: LogData;
  switch (kind) {
    case 'crisis':
      logType = 'abc';
      data = { antecedent: labels.notInformed, behavior: labels.crisis, consequence: labels.notInformed };
      break;
    case 'mood':
      logType = 'mood';
      data = { level: moodLevel ?? 3 };
      break;
    default:
      logType = kind;
      data = {};
  }
  return { childId, logType, occurredAt: now.toISOString(), data, notes: null };
}

/** How far back "Como da última vez" looks for something to repeat. */
const REPEAT_WINDOW_MS = 48 * 60 * 60 * 1000;
const REPEATABLE: LogType[] = ['sleep', 'food'];

function hasDetails(log: DailyLog): boolean {
  const data = (log.data ?? {}) as Record<string, unknown>;
  return Object.values(data).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== ''));
}

/** The latest sleep and food entries with details, newest first: one tap repeats them. */
export function pickRepeatable(logs: DailyLog[]): DailyLog[] {
  const sorted = [...logs].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
  return REPEATABLE.map((type) => sorted.find((log) => log.logType === type && hasDetails(log))).filter(
    (log): log is DailyLog => Boolean(log),
  );
}

function readRememberedChild(): string | null {
  try {
    return localStorage.getItem(ONE_TAP_CHILD_KEY);
  } catch {
    return null;
  }
}

interface OneTapLogSheetProps {
  open: boolean;
  onClose: () => void;
  childrenList: { id: string; name: string }[];
  /** Child to start on when nothing is remembered (e.g. the Logs page filter). */
  preferredChildId?: string;
  /** "Outro": opens the full log form for this child. */
  onMore: (childId: string) => void;
  /** Called after a save or an undo, so a list on screen can refresh. */
  onChanged?: () => void;
  /** Open straight on the mood levels (the "Humor" home-screen shortcut). */
  startOnMood?: boolean;
}

export default function OneTapLogSheet({ open, onClose, childrenList, preferredChildId, onMore, onChanged, startOnMood = false }: OneTapLogSheetProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const { submit } = useOutbox();
  const [childId, setChildId] = useState<string>('');
  const [step, setStep] = useState<'kind' | 'mood'>('kind');
  const [saving, setSaving] = useState(false);
  const [repeatable, setRepeatable] = useState<DailyLog[]>([]);

  useEffect(() => {
    setRepeatable([]);
    if (!open || !childId) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const from = new Date(Date.now() - REPEAT_WINDOW_MS).toISOString();
        const page = await logApi.getLogs(await getToken(), { childId, from, page: 1, limit: 50 }, controller.signal);
        if (!controller.signal.aborted) setRepeatable(pickRepeatable(page.data ?? []));
      } catch {
        /* offline or failing: the usual buttons are enough */
      }
    })();
    return () => controller.abort();
  }, [open, childId, getToken]);

  useEffect(() => {
    if (!open) return;
    setStep(startOnMood ? 'mood' : 'kind');
    const remembered = readRememberedChild();
    const valid = (id: string | null | undefined) => !!id && childrenList.some((c) => c.id === id);
    setChildId(
      valid(remembered) ? remembered! : valid(preferredChildId) ? preferredChildId! : childrenList[0]?.id ?? '',
    );
  }, [open, childrenList, preferredChildId, startOnMood]);

  const chooseChild = (id: string) => {
    setChildId(id);
    try {
      localStorage.setItem(ONE_TAP_CHILD_KEY, id);
    } catch {
      /* armazenamento indisponível: só não lembra */
    }
  };

  const save = async (kind: OneTapKind, moodLevel?: MoodData['level'], repeatData?: LogData) => {
    if (!childId || saving) return;
    setSaving(true);
    const payload = buildOneTapPayload(
      kind,
      childId,
      { crisis: t('oneTapLog.crisisBehavior'), notInformed: t('oneTapLog.notInformed') },
      moodLevel,
    );
    if (repeatData) payload.data = repeatData;
    try {
      const outcome = await submit(LOG_KIND, payload, (token) => logApi.createLog(token, payload));
      if (outcome.queued) {
        // Sem rede: fica na caixa de saída e sobe sozinho quando a conexão voltar.
        onClose();
        onChanged?.();
        toast.info(t('oneTapLog.savedOffline', { kind: t(`oneTapLog.kinds.${kind}`) }));
        if (kind === 'crisis') announceHardDay({ childId });
        return;
      }
      const log = outcome.result;
      onClose();
      onChanged?.();
      // Already saved: the calm moment comes after, never in the way.
      confirmTap();
      if (kind === 'crisis') announceHardDay({ logId: log.id, childId });
      toast.success(t('oneTapLog.saved', { kind: t(`oneTapLog.kinds.${kind}`) }), undefined, {
        actions: [
          {
            label: t('oneTapLog.undo'),
            onClick: () => {
              void (async () => {
                try {
                  await logApi.deleteLog(await getToken(), log.id);
                  toast.info(t('oneTapLog.undone'));
                  onChanged?.();
                } catch {
                  toast.error(t('oneTapLog.undoError'));
                }
              })();
            },
          },
          {
            label: t('oneTapLog.details'),
            onClick: () => navigate(`/logs?edit=${encodeURIComponent(log.id)}`),
          },
        ],
      });
    } catch {
      toast.error(t('oneTapLog.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <GumroadModal open={open} onClose={onClose} closeDisabled={saving} title={t('oneTapLog.title')}>
      {childrenList.length > 1 && (
        <div className="onetap-children" role="radiogroup" aria-label={t('oneTapLog.child')}>
          {childrenList.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === childId}
              className="onetap-child"
              onClick={() => chooseChild(c.id)}
            >
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      {step === 'kind' && (
        <div className="onetap-grid">
          {KINDS.map(({ kind, emoji }) => (
            <button
              key={kind}
              type="button"
              className="onetap-chip"
              disabled={saving || !childId}
              onClick={() => (kind === 'mood' ? setStep('mood') : void save(kind))}
            >
              <span className="onetap-chip-emoji" aria-hidden="true">{emoji}</span>
              {t(`oneTapLog.kinds.${kind}`)}
            </button>
          ))}
          <button
            type="button"
            className="onetap-chip"
            disabled={saving || !childId}
            onClick={() => {
              onClose();
              onMore(childId);
            }}
          >
            <span className="onetap-chip-emoji" aria-hidden="true">✏️</span>
            {t('oneTapLog.kinds.other')}
          </button>
        </div>
      )}

      {step === 'kind' && repeatable.length > 0 && (
        <div className="onetap-repeat">
          <p className="onetap-repeat__label">{t('oneTapLog.repeat.label')}</p>
          {repeatable.map((log) => (
            <button
              key={log.id}
              type="button"
              className="onetap-repeat__item"
              disabled={saving}
              onClick={() => void save(log.logType as OneTapKind, undefined, log.data)}
            >
              <span aria-hidden="true">{log.logType === 'sleep' ? '🌙' : '🍽️'}</span>
              <span>
                <strong>{t(`oneTapLog.kinds.${log.logType}`)}</strong> · {logSummary(log, t)}
              </span>
            </button>
          ))}
        </div>
      )}

      {step === 'mood' && (
        <>
          <p style={{ margin: '0 0 10px' }}>{t('oneTapLog.moodQuestion')}</p>
          <div className="onetap-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
            {MOOD_LEVELS.map(({ level, emoji }) => (
              <button
                key={level}
                type="button"
                className="onetap-chip"
                disabled={saving}
                aria-label={t(`oneTapLog.moodLevel.${level}`)}
                onClick={() => void save('mood', level)}
              >
                <span className="onetap-chip-emoji" aria-hidden="true">{emoji}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStep('kind')}
            className="vela-text-action"
            style={{ marginTop: 12 }}
          >
            {t('p2Logs.quick.back')}
          </button>
        </>
      )}
    </GumroadModal>
  );
}
