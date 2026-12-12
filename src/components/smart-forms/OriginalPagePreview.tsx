import React from 'react';
import { Flex, Box } from '@radix-ui/themes';
import { ChevronLeftIcon, ChevronRightIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { borders, colors, fonts, radii, shadows, spacing } from '../../theme/tokens';
import type { NormalizedBox, SmartFormField } from '../../types/smartForms';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';

interface OriginalPagePreviewProps {
  pageUrls: string[];
  activePage: number;
  onPageChange: (page: number) => void;
  activeField?: SmartFormField | null;
}

function HighlightOverlay({ box, label }: { box: NormalizedBox; label?: string }) {
  return (
    <div
      aria-label={label}
      style={{
        position: 'absolute',
        left: `${Math.max(0, Math.min(1, box.x)) * 100}%`,
        top: `${Math.max(0, Math.min(1, box.y)) * 100}%`,
        width: `${Math.max(0.02, Math.min(1, box.w)) * 100}%`,
        height: `${Math.max(0.02, Math.min(1, box.h)) * 100}%`,
        border: `2px solid ${colors.accent}`,
        backgroundColor: colors['accent-soft'],
        opacity: 0.55,
        borderRadius: '4px',
        pointerEvents: 'none',
        boxSizing: 'border-box',
      }}
    />
  );
}

const OriginalPagePreview: React.FC<OriginalPagePreviewProps> = ({
  pageUrls,
  activePage,
  onPageChange,
  activeField,
}) => {
  const { t } = useTranslation();
  const totalPages = pageUrls.length;
  const safePage = Math.max(1, Math.min(Math.max(1, totalPages), activePage));
  const currentUrl = pageUrls[safePage - 1];

  const fieldOnThisPage = activeField?.target?.page === safePage;
  const optionBoxes = fieldOnThisPage
    ? (activeField?.options?.map((o) => o.box).filter((b): b is NormalizedBox => Boolean(b)) ?? [])
    : [];

  return (
    <Box
      style={{
        backgroundColor: colors.surface,
        border: borders.default,
        borderRadius: radii.lg,
        boxShadow: shadows['card-sm'],
        padding: spacing.md,
      }}
    >
      <Flex justify="between" align="center" mb="3" gap="2">
        <GumroadText level="caption" as="span" style={{ fontFamily: fonts.display, fontWeight: 700 }}>
          {t('smartForms.preview.originalPageTitle')}
        </GumroadText>
        {totalPages > 1 && (
          <Flex align="center" gap="2">
            <GumroadButton
              variant="secondary"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label={t('smartForms.preview.prevPage')}
              style={{ padding: '4px 10px', height: '32px' }}
            >
              <ChevronLeftIcon aria-hidden="true" />
            </GumroadButton>
            <GumroadText level="caption" as="span" style={{ fontWeight: 600 }}>
              {t('smartForms.preview.pageCounter', { current: safePage, total: totalPages })}
            </GumroadText>
            <GumroadButton
              variant="secondary"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label={t('smartForms.preview.nextPage')}
              style={{ padding: '4px 10px', height: '32px' }}
            >
              <ChevronRightIcon aria-hidden="true" />
            </GumroadButton>
          </Flex>
        )}
      </Flex>

      {currentUrl ? (
        <div
          className="paper-surface"
          style={{
            position: 'relative',
            width: '100%',
            borderRadius: radii.md,
            overflow: 'hidden',
            border: borders.hairline,
            backgroundColor: '#FFFFFF',
          }}
        >
          <img
            src={currentUrl}
            alt={t('smartForms.preview.pageAlt', { page: safePage })}
            style={{ width: '100%', height: 'auto', display: 'block' }}
          />
          {fieldOnThisPage && activeField?.target?.box && (
            <HighlightOverlay box={activeField.target.box} label={activeField.label} />
          )}
          {optionBoxes.map((box, idx) => (
            <HighlightOverlay key={idx} box={box} />
          ))}
        </div>
      ) : (
        <Box
          style={{
            padding: spacing.xl,
            textAlign: 'center',
            backgroundColor: colors['surface-cream'],
            borderRadius: radii.md,
          }}
        >
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('smartForms.preview.unavailable')}
          </GumroadText>
        </Box>
      )}
    </Box>
  );
};

export default OriginalPagePreview;
