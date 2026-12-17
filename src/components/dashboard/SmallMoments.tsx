import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex, IconButton } from '@radix-ui/themes';
import { useAuthContext } from '../../context/AuthContext';
import { momentsApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { Memory, Win } from '../../types/moments';
import GumroadCard from '../design-system/GumroadCard';
import { GumroadText } from '../design-system/GumroadHeading';
import { VelaMark } from '../brand/VelaMark';
import { colors, spacing } from '../../theme/tokens';
import { formatShortDate } from '../../utils/date';
import type { MomentSlotProps } from './momentSlot';

const MAX_CHILDREN = 4;
const seenKey = (childId: string) => `vela.moments.seen.${childId}`;
const memoryKey = (childId: string) => `vela.moments.memory.${childId}`;
const today = () => new Date().toLocaleDateString('sv-SE');
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

function readSeen(childId: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(seenKey(childId)) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Lembra o momento como visto: localStorage (offline e sem piscar) e servidor,
 * que é a fonte da verdade e vale em outro aparelho. Falha de rede é ignorada.
 */
export function markMomentSeen(token: string | null, childId: string, key: string): void {
  try {
    const seen = readSeen(childId);
    if (!seen.includes(key)) localStorage.setItem(seenKey(childId), JSON.stringify([...seen, key].slice(-200)));
  } catch {
    // Sem armazenamento: o momento só não fica lembrado localmente.
  }
  momentsApi.markSeen(token, childId, [key]).catch(() => undefined);
}

const memoryDismissedToday = (childId: string) => {
  try {
    return localStorage.getItem(memoryKey(childId)) === today();
  } catch {
    return false;
  }
};

const Star: React.FC = () => (
  <svg width={28} height={28} viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flexShrink: 0 }}>
    <path
      d="M12 3 L14.1 9.2 L20.5 9.3 L15.4 13.2 L17.3 19.5 L12 15.7 L6.7 19.5 L8.6 13.2 L3.5 9.3 L9.9 9.2 Z"
      fill={colors['brand-yellow']}
      stroke={colors.ink}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const memoryLink = (m: Memory) =>
  m.kind === 'goal_progress' ? `/goals/${encodeURIComponent(m.refId)}`
    : m.kind === 'milestone' ? '/evolucao?aba=desenvolvimento'
    : m.kind === 'learning' ? '/evolucao?aba=aprendizados'
    : '/logs';

interface Picked<T> { childId: string; name: string; item: T }

const Dismiss: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <IconButton variant="ghost" color="gray" aria-label={label} onClick={onClick} style={{ minWidth: 44, minHeight: 44 }}>
    <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>×</span>
  </IconButton>
);

/**
 * Home: uma pequena vitória (uma de cada vez, nunca repetida) e, se houver,
 * uma lembrança de "há um ano". Nada de pontos, confete ou sequência perdida.
 */
const SmallMoments: React.FC<{ childrenList: ChildData[] } & MomentSlotProps> = ({ childrenList, active = true, onAvailability }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [win, setWin] = useState<Picked<Win> | null>(null);
  const [memory, setMemory] = useState<Picked<Memory> | null>(null);
  const [settled, setSettled] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;
  const ids = childrenList.slice(0, MAX_CHILDREN).map((c) => c.id).join(',');

  useEffect(() => {
    const ctrl = new AbortController();
    const kids = childrenList.slice(0, MAX_CHILDREN);
    (async () => {
      try {
        const token = await getTokenRef.current();
        const results = await Promise.all(
          kids.map((c) => momentsApi.get(token, c.id, ctrl.signal).catch(() => null)),
        );
        if (ctrl.signal.aborted) return;
        let w: Picked<Win> | null = null;
        let m: Picked<Memory> | null = null;
        results.forEach((r, i) => {
          if (!r) return;
          const kid = kids[i];
          const seen = readSeen(kid.id);
          const fresh = r.wins.find((x) => !seen.includes(x.id));
          if (!w && fresh) w = { childId: kid.id, name: firstName(kid.name), item: fresh };
          if (!m && r.memory && !memoryDismissedToday(kid.id) && !seen.includes(r.memory.id)) {
            m = { childId: kid.id, name: firstName(kid.name), item: r.memory };
          }
        });
        // Uma coisa de cada vez: se há vitória, a lembrança espera outra visita.
        setWin(w);
        setMemory(w ? null : m);
        setSettled(true);
      } catch {
        // Momentos são opcionais: uma falha só os esconde.
        setSettled(true);
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  // Marcada como vista só quando de fato aparece: um cartão que espera não gasta nada.
  useEffect(() => {
    if (!active || !win) return;
    const { childId, item } = win;
    void getTokenRef.current().then(
      (token) => markMomentSeen(token, childId, item.id),
      () => undefined,
    );
  }, [active, win]);

  useEffect(() => {
    if (settled) reportRef.current?.(win !== null || memory !== null);
  }, [settled, win, memory]);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  if (!active || (!win && !memory)) return null;

  const copyMoment = async (id: string, textToCopy: string) => {
    try {
      await navigator.clipboard?.writeText(textToCopy);
      setCopiedId(id);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 2500);
    } catch {
      // Clipboard indisponível: silêncio calmo.
    }
  };

  const winText = (p: Picked<Win>) => {
    const w = p.item;
    switch (w.kind) {
      case 'calm_streak':
        return t(`moments.win.calm.${w.days}`, { name: p.name });
      case 'goal_progress':
        return t('moments.win.goal', { name: p.name, title: w.title });
      case 'milestone':
        return t('moments.win.milestone', { name: p.name, title: w.title });
      default:
        return t('moments.win.firstLog', { name: p.name, type: t(`moments.logType.${w.logType}`, { defaultValue: w.logType }) });
    }
  };

  return (
    <Flex direction="column" gap="2" style={{ marginBottom: spacing.lg }}>
      {win && (
        <GumroadCard color="cream" shadow="none" padding="md">
          <Flex align="start" gap="3" data-testid="small-win">
            {win.item.kind === 'calm_streak' ? <VelaMark size={32} /> : <Star />}
            <Flex direction="column" gap="1" style={{ flex: 1 }}>
              <GumroadText level="body-md" as="p" style={{ margin: 0 }}>
                {winText(win)}
              </GumroadText>
              <button
                type="button"
                className="vela-text-action"
                onClick={() => void copyMoment(win.item.id, winText(win))}
                style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
              >
                {copiedId === win.item.id ? `✓ ${t('moments.copied')}` : t('moments.copy')}
              </button>
            </Flex>
            <Dismiss label={t('moments.dismiss')} onClick={() => setWin(null)} />
          </Flex>
        </GumroadCard>
      )}
      {memory && (
        <GumroadCard color="cream" shadow="none" padding="md">
          <Flex align="start" gap="3" data-testid="memory">
            <Flex direction="column" gap="1" style={{ flex: 1 }}>
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
                {t(memory.item.monthsAgo === 12 ? 'moments.memory.yearAgo' : 'moments.memory.halfYearAgo', {
                  date: formatShortDate(memory.item.date, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }),
                  name: memory.name,
                })}
              </GumroadText>
              {memory.item.title && memory.item.kind !== 'daily_log' && (
                <GumroadText level="body-md" as="p" style={{ margin: 0, fontWeight: 600 }}>{memory.item.title}</GumroadText>
              )}
              <GumroadText level="body-md" as="p" style={{ margin: 0 }}>{memory.item.text}</GumroadText>
              <Flex align="center" gap="3" wrap="wrap">
                <Link to={memoryLink(memory.item)} className="vela-text-action" style={{ paddingLeft: 0 }}>
                  {t('moments.memory.open')}
                </Link>
                <button
                  type="button"
                  className="vela-text-action"
                  onClick={() =>
                    void copyMoment(
                      memory.item.id,
                      [memory.item.title && memory.item.kind !== 'daily_log' ? memory.item.title : null, memory.item.text]
                        .filter(Boolean)
                        .join(' — '),
                    )
                  }
                  style={{ paddingLeft: 0 }}
                >
                  {copiedId === memory.item.id ? `✓ ${t('moments.copied')}` : t('moments.copy')}
                </button>
              </Flex>
            </Flex>
            <Dismiss
              label={t('moments.dismiss')}
              onClick={() => {
                try {
                  localStorage.setItem(memoryKey(memory.childId), today());
                } catch {
                  // ignore
                }
                // Dispensada é vista: não volta amanhã nem em outro aparelho.
                void getTokenRef.current().then(
                  (token) => markMomentSeen(token, memory.childId, memory.item.id),
                  () => undefined,
                );
                setMemory(null);
              }}
            />
          </Flex>
        </GumroadCard>
      )}
    </Flex>
  );
};

export default SmallMoments;
