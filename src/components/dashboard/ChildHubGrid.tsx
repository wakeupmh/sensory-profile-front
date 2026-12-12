import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import {
  PersonIcon,
  BarChartIcon,
  BookmarkIcon,
  TargetIcon,
} from '@radix-ui/react-icons';
import type { ChildData } from '../../services/api';
import { borders, colors, radii, spacing, typography } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';

interface ChildHubGridProps {
  childrenList: ChildData[];
}

const AVATAR_BG_CYCLE = [
  colors['brand-cyan'],
  colors['brand-lavender'],
  colors['brand-mint'],
  colors['brand-peach'],
  colors['brand-yellow'],
];

function formatChildAge(birthDate?: string): number | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - parsed.getFullYear();
  const monthDiff = now.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < parsed.getDate())) {
    years -= 1;
  }
  return years >= 0 && years < 120 ? years : null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const shortcutChipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '6px 12px',
  minHeight: '34px',
  borderRadius: radii.pill,
  border: borders.default,
  backgroundColor: colors.canvas,
  color: colors.ink,
  textDecoration: 'none',
  fontFamily: typography.button.font,
  fontSize: '12px',
  fontWeight: 600,
  whiteSpace: 'nowrap',
  transition: 'transform 0.12s ease, background-color 0.12s ease',
};

const ChildHubGrid: React.FC<ChildHubGridProps> = ({ childrenList }) => {
  const { t } = useTranslation();

  if (childrenList.length === 0) return null;

  return (
    <Box asChild mb="6">
      <section aria-label={t('dashboard.hub.childrenTitle')}>
        <Flex justify="between" align="center" gap="3" mb="3" wrap="wrap">
          <GumroadHeading
            level="title-md"
            as="h2"
          >
            {t('dashboard.hub.childrenTitle')}
          </GumroadHeading>
          <Link
            to="/children"
            style={{
              fontFamily: typography['nav-link'].font,
              fontSize: '13px',
              fontWeight: 600,
              color: colors['ink-muted'],
              textDecoration: 'underline',
              textUnderlineOffset: '3px',
            }}
          >
            {t('dashboard.hub.manageChildren')}
          </Link>
        </Flex>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: '16px',
          }}
        >
          {childrenList.map((child, idx) => {
            const age = formatChildAge(child.birthDate);
            const avatarBg = AVATAR_BG_CYCLE[idx % AVATAR_BG_CYCLE.length];

            return (
              <GumroadCard
                key={child.id}
                color="white"
                shadow="sm"
                padding="md"
              >
                <Flex direction="column" gap="4" style={{ height: '100%' }}>
                  {/* Child Identity */}
                  <Flex align="center" justify="between" gap="3">
                    <Flex align="center" gap="3" style={{ minWidth: 0 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: radii.full,
                          backgroundColor: avatarBg,
                          color: colors['ink-on-brand'],
                          border: borders.default,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: typography['title-sm'].font,
                          fontWeight: 700,
                          fontSize: '15px',
                          flexShrink: 0,
                        }}
                      >
                        {getInitials(child.name)}
                      </span>
                      <Box style={{ minWidth: 0 }}>
                        <GumroadHeading
                          level="title-md"
                          as="h3"
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {child.name}
                        </GumroadHeading>
                        {age !== null && (
                          <GumroadText
                            level="caption"
                            as="p"
                            color={colors['ink-muted']}
                            style={{ marginTop: '2px', fontFamily: typography['body-sm'].font }}
                          >
                            {t('dashboard.hub.childAge', { count: age })}
                          </GumroadText>
                        )}
                      </Box>
                    </Flex>

                    <GumroadButton variant="primary" size="sm" asChild>
                      <Link
                        to={`/children/${child.id}`}
                        style={{ textDecoration: 'none', whiteSpace: 'nowrap' }}
                      >
                        <PersonIcon width={14} height={14} aria-hidden="true" />
                        {t('dashboard.consolidatedReport.viewProfile')}
                      </Link>
                    </GumroadButton>
                  </Flex>

                  {/* Direct Care Shortcuts */}
                  <Flex gap="2" wrap="wrap" style={{ marginTop: 'auto', paddingTop: spacing.xxs }}>
                    <Link
                      to={`/consolidated/${child.id}`}
                      style={shortcutChipStyle}
                    >
                      <BarChartIcon width={14} height={14} aria-hidden="true" />
                      {t('dashboard.hub.shortcuts.consolidated')}
                    </Link>
                    <Link
                      to="/learnings"
                      style={shortcutChipStyle}
                    >
                      <BookmarkIcon width={14} height={14} aria-hidden="true" />
                      {t('dashboard.hub.shortcuts.learnings')}
                    </Link>
                    <Link
                      to="/goals"
                      style={shortcutChipStyle}
                    >
                      <TargetIcon width={14} height={14} aria-hidden="true" />
                      {t('dashboard.hub.shortcuts.goals')}
                    </Link>
                  </Flex>
                </Flex>
              </GumroadCard>
            );
          })}
        </div>
      </section>
    </Box>
  );
};

export default ChildHubGrid;
