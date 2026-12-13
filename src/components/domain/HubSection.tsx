import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRightIcon, PlusIcon } from '@radix-ui/react-icons';
import GumroadCard from '../design-system/GumroadCard';
import { colors, fonts, radii, spacing } from '../../theme/tokens';

type Tone = 'cyan' | 'lavender' | 'yellow' | 'mint' | 'salmon' | 'peach';

interface HubSectionProps {
  title: string;
  count: number;
  /** Opens the section's panel (list, add, edit). */
  onOpen: () => void;
  disabled?: boolean;
  tone?: Tone;
  children: React.ReactNode;
}

/**
 * One calm section of a hub page: the whole header opens it, the count is
 * a quiet number, and an empty section offers one thing to do: add.
 * Replaces the card + coloured badge + "Gerenciar" button repeated across
 * Saúde, Desenvolvimento and Educação.
 */
const HubSection: React.FC<HubSectionProps> = ({ title, count, onOpen, disabled, tone = 'cyan', children }) => {
  const { t } = useTranslation();
  return (
    <GumroadCard
      color="white"
      shadow="none"
      padding="md"
      // Calm paper: a hairline and a soft lift instead of the heavy outline and offset shadow.
      style={{ border: `1px solid ${colors['border-subtle']}`, boxShadow: '0 4px 16px rgba(10, 10, 26, 0.06)', borderRadius: radii.xl }}
    >
      <h2 style={{ margin: 0 }}>
        <button
          type="button"
          onClick={onOpen}
          disabled={disabled}
          aria-label={t('hub.open', { title, count })}
          className="hub-head"
          style={{
            width: '100%',
            minHeight: 48,
            display: 'flex',
            alignItems: 'center',
            gap: spacing.sm,
            padding: `0 ${spacing.xxs}`,
            border: 'none',
            background: 'transparent',
            cursor: disabled ? 'default' : 'pointer',
            color: colors.ink,
            textAlign: 'left',
            borderRadius: radii.md,
          }}
        >
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: colors[`brand-${tone}`], border: `1.5px solid ${colors.ink}`, flexShrink: 0 }} />
          <span style={{ flex: 1, fontFamily: fonts.display, fontSize: '18px', fontWeight: 700 }}>{title}</span>
          <span style={{ fontFamily: fonts.display, fontSize: '15px', color: colors['ink-muted'] }}>{count}</span>
          <ChevronRightIcon aria-hidden="true" width={20} height={20} style={{ color: colors['ink-muted'] }} />
        </button>
      </h2>
      <div style={{ marginTop: spacing.xs }}>{children}</div>
      {count === 0 && !disabled && (
        <button type="button" onClick={onOpen} className="sky-link" style={{ marginTop: spacing.xxs, gap: 6, fontSize: '15px' }}>
          <PlusIcon aria-hidden="true" /> {t('hub.add')}
        </button>
      )}
    </GumroadCard>
  );
};

export default HubSection;
