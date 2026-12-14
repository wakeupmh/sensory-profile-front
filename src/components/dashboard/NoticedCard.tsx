import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex, IconButton } from '@radix-ui/themes';
import { useAuthContext } from '../../context/AuthContext';
import { noticedApi } from '../../services/api';
import type { ChildData } from '../../services/api';
import type { Noticed } from '../../types/noticed';
import GumroadCard from '../design-system/GumroadCard';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';
import type { MomentSlotProps } from './momentSlot';

const MAX_CHILDREN = 4;
export const dismissedKey = (childId: string) => `vela.noticed.dismissed.${childId}`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Dispensada nesta semana? Guarda o `weekStart` dispensado; a semana seguinte volta a aparecer. */
function isDismissed(childId: string, weekStart: string): boolean {
  try {
    return localStorage.getItem(dismissedKey(childId)) === weekStart;
  } catch {
    return false;
  }
}

interface Picked { childId: string; name: string; noticed: Noticed }

/**
 * Home: "Você reparou?", uma observação por semana, em tom de pergunta.
 * Some quando não há nada, quando dá erro, ou quando a família a fechou.
 */
const NoticedCard: React.FC<{ childrenList: ChildData[] } & MomentSlotProps> = ({ childrenList, active = true, onAvailability }) => {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [picked, setPicked] = useState<Picked | null>(null);
  const [settled, setSettled] = useState(false);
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
          kids.map((c) => noticedApi.get(token, c.id, ctrl.signal).catch(() => null)),
        );
        if (ctrl.signal.aborted) return;
        let found: Picked | null = null;
        for (let i = 0; i < results.length && !found; i++) {
          const r = results[i];
          if (!r?.noticed || isDismissed(kids[i].id, r.noticed.weekStart)) continue;
          found = { childId: kids[i].id, name: firstName(kids[i].name), noticed: r.noticed };
        }
        setPicked(found);
        setSettled(true);
      } catch {
        // Observação é opcional: uma falha só a esconde.
        if (!ctrl.signal.aborted) {
          setPicked(null);
          setSettled(true);
        }
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  useEffect(() => {
    if (settled) reportRef.current?.(picked !== null);
  }, [settled, picked]);

  if (!active || !picked) return null;

  const { noticed, name, childId } = picked;
  // `count` picks the singular/plural (and "zero") wording for this week's number.
  const thisWeek = noticed.params.thisWeek;
  const params = { ...noticed.params, name, ...(typeof thisWeek === 'number' ? { count: thisWeek } : {}) };
  const text = t(noticed.key, params);

  const dismiss = () => {
    try {
      localStorage.setItem(dismissedKey(childId), noticed.weekStart);
    } catch {
      // Sem armazenamento: some só nesta visita.
    }
    setPicked(null);
  };

  return (
    <GumroadCard color="cream" shadow="none" padding="md" style={{ marginBottom: spacing.lg }}>
      <Flex align="start" gap="3" data-testid="noticed-card">
        <Flex direction="column" gap="1" style={{ flex: 1 }}>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ margin: 0 }}>
            {t('noticed.title')}
          </GumroadText>
          <GumroadText level="body-md" as="p" style={{ margin: 0 }}>
            {text}
          </GumroadText>
        </Flex>
        <IconButton
          variant="ghost"
          color="gray"
          aria-label={t('noticed.dismiss')}
          onClick={dismiss}
          style={{ minWidth: 44, minHeight: 44 }}
        >
          <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>×</span>
        </IconButton>
      </Flex>
    </GumroadCard>
  );
};

export default NoticedCard;
