import React from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { borders, colors, spacing, radii, shadows, applyTypography, fonts } from '../../theme/tokens';
import { GumroadText } from '../design-system/GumroadHeading';
import type { TimelineEvent } from '../../types/child';
import { TIMELINE_TYPE_LABELS, TIMELINE_TYPE_COLORS } from '../../types/child';

interface TimelineEventCardProps {
  event: TimelineEvent;
}

const TimelineEventCard: React.FC<TimelineEventCardProps> = ({ event }) => {
  const { t, i18n } = useTranslation();
  const colorConfig = TIMELINE_TYPE_COLORS[event.type];
  const label = t(`cChildProfile.timelineType.${event.type}`, { defaultValue: TIMELINE_TYPE_LABELS[event.type] });
  const dateStr = new Date(event.occurredAt).toLocaleString(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      style={{
        display: 'flex',
        backgroundColor: colors.surface,
        border: borders.default,
        borderRadius: radii.md,
        boxShadow: shadows['card-sm'],
        overflow: 'hidden',
      }}
    >
      {/* Left accent bar */}
      <div
        style={{
          width: '6px',
          flexShrink: 0,
          backgroundColor: colorConfig.bg,
        }}
      />

      {/* Content */}
      <Flex direction="column" gap="1" style={{ padding: `${spacing.sm} ${spacing.md}`, flex: 1, minWidth: 0 }}>
        <Flex align="center" gap="2" wrap="wrap">
          {/* Type badge */}
          <span
            style={{
              backgroundColor: colorConfig.bg,
              color: colorConfig.text,
              fontFamily: fonts.body,
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: radii.pill,
              border: `1.5px solid ${colors.border}`,
              whiteSpace: 'nowrap',
            }}
          >
            {label}
          </span>
          {/* Date */}
          <GumroadText level="body-sm" as="span" color={colors['ink-muted']} style={{ whiteSpace: 'nowrap' }}>
            {dateStr}
          </GumroadText>
        </Flex>

        {/* Não é um GumroadHeading: cada card da timeline não é uma seção —
            evita poluir a navegação por headings dos leitores de tela */}
        <p style={{ ...applyTypography('title-sm'), color: colors.ink, fontWeight: 700, wordBreak: 'break-word', margin: 0 }}>
          {event.title}
        </p>

        {event.subtitle && (
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ wordBreak: 'break-word' }}>
            {event.subtitle}
          </GumroadText>
        )}
      </Flex>
    </div>
  );
};

export default TimelineEventCard;
