import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import {
  ActivityLogIcon,
  SpeakerLoudIcon,
  BookmarkIcon,
  PlusIcon,
} from '@radix-ui/react-icons';
import { borders, colors, radii, shadows, spacing, typography } from '../../theme/tokens';
import { GumroadText } from '../design-system/GumroadHeading';

interface QuickActionItem {
  to: string;
  labelKey: string;
  hintKey: string;
  iconBg: string;
  icon: React.ComponentType<{ width?: number; height?: number; 'aria-hidden'?: boolean }>;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    to: '/logs',
    labelKey: 'dashboard.hub.quickActions.dailyLog',
    hintKey: 'dashboard.hub.quickActions.dailyLogHint',
    iconBg: colors['brand-cyan'],
    icon: ActivityLogIcon,
  },
  {
    to: '/relato-do-dia',
    labelKey: 'dashboard.hub.quickActions.voiceReport',
    hintKey: 'dashboard.hub.quickActions.voiceReportHint',
    iconBg: colors['brand-lavender'],
    icon: SpeakerLoudIcon,
  },
  {
    to: '/learnings',
    labelKey: 'dashboard.hub.quickActions.newLearning',
    hintKey: 'dashboard.hub.quickActions.newLearningHint',
    iconBg: colors['brand-mint'],
    icon: BookmarkIcon,
  },
  {
    to: '/assessment/new',
    labelKey: 'dashboard.hub.quickActions.newAssessment',
    hintKey: 'dashboard.hub.quickActions.newAssessmentHint',
    iconBg: colors['brand-yellow'],
    icon: PlusIcon,
  },
];

const QuickActionsStrip: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Box asChild mb="6">
      <section aria-label={t('dashboard.hub.quickActionsTitle')}>
        <h2
          style={{
            fontFamily: typography['caption-uppercase'].font,
            fontSize: typography['caption-uppercase'].size,
            fontWeight: typography['caption-uppercase'].weight,
            lineHeight: typography['caption-uppercase'].lh,
            letterSpacing: typography['caption-uppercase'].ls,
            textTransform: 'uppercase',
            color: colors['ink-muted'],
            margin: 0,
            marginBottom: spacing.sm,
          }}
        >
          {t('dashboard.hub.quickActionsTitle')}
        </h2>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: '12px',
          }}
        >
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="gumroad-card-interactive"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px 16px',
                  minHeight: '68px',
                  textDecoration: 'none',
                  backgroundColor: colors.surface,
                  color: colors.ink,
                  border: borders.default,
                  borderRadius: radii.lg,
                  boxShadow: shadows['card-sm'],
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: radii.md,
                    backgroundColor: action.iconBg,
                    color: colors['ink-on-brand'],
                    border: borders.default,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon width={18} height={18} aria-hidden={true} />
                </span>
                <Flex direction="column" gap="0" style={{ minWidth: 0 }}>
                  <span
                    style={{
                      fontFamily: typography['title-sm'].font,
                      fontSize: '14px',
                      fontWeight: 700,
                      lineHeight: 1.25,
                      color: colors.ink,
                    }}
                  >
                    {t(action.labelKey)}
                  </span>
                  <GumroadText
                    level="caption"
                    as="span"
                    color={colors['ink-muted']}
                    style={{
                      fontFamily: typography['body-sm'].font,
                      fontSize: '12px',
                      fontWeight: 400,
                      marginTop: '2px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {t(action.hintKey)}
                  </GumroadText>
                </Flex>
              </Link>
            );
          })}
        </div>
      </section>
    </Box>
  );
};

export default QuickActionsStrip;
