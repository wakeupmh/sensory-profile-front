import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import VelaMark from '../brand/VelaMark';
import { spacing } from '../../theme/tokens';

/** The Home tour stores its state under this key; hints wait until it is done. */
const TOUR_KEY = 'vela.tour.v1';
const hintKey = (id: string) => `vela.hint.${id}`;

// One hint on screen at a time: the first one that mounts holds the slot.
let holder: symbol | null = null;

/** Shown only when the home tour is finished and this hint was never dismissed. */
function eligible(id: string): boolean {
  try {
    if (localStorage.getItem(TOUR_KEY) !== 'done') return false;
    return localStorage.getItem(hintKey(id)) !== 'done';
  } catch {
    // No usable storage: stay quiet rather than show a hint that cannot be dismissed.
    return false;
  }
}

/**
 * A small, one-time note at the top of a section. It explains what the place
 * is for, in one or two sentences, and goes away for good when dismissed.
 */
export default function SectionHint({ id, children }: { id: string; children: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const token = useRef<symbol | null>(null);

  useLayoutEffect(() => {
    if (holder !== null || !eligible(id)) return undefined;
    const mine = Symbol(id);
    holder = mine;
    token.current = mine;
    setOpen(true);
    return () => {
      if (holder === mine) holder = null;
    };
  }, [id]);

  const dismiss = () => {
    try {
      localStorage.setItem(hintKey(id), 'done');
    } catch {
      /* private mode: the hint may come back, which is harmless */
    }
    if (token.current !== null && holder === token.current) holder = null;
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div role="note" className="vela-hint" data-hint={id} style={{ marginBottom: spacing.md }}>
      <GumroadCard color="cream" shadow="sm" padding="md">
        <Flex align="center" gap="3" wrap="wrap">
          <span style={{ display: 'flex', flexShrink: 0 }}>
            <VelaMark size={22} />
          </span>
          <GumroadText level="body-sm" as="p" style={{ flex: 1, minWidth: 180, margin: 0 }}>
            {children}
          </GumroadText>
          <GumroadButton variant="secondary" size="sm" onClick={dismiss} style={{ minHeight: 44 }}>
            <span aria-hidden="true">×</span>
            {t('hints.dismiss')}
          </GumroadButton>
        </Flex>
      </GumroadCard>
    </div>
  );
}
