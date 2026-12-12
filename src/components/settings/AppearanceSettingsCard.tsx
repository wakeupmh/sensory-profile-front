import React from 'react';
import { Box, Flex, Switch } from '@radix-ui/themes';
import {
  CheckIcon,
  DesktopIcon,
  MoonIcon,
  ResetIcon,
  SunIcon,
} from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import {
  DEFAULT_APPEARANCE,
  useTheme,
  type AccentPalette,
  type TextScale,
  type ThemePreference,
  type VisualStyle,
} from '../../context/ThemeContext';
import { borders, colors, radii, shadows, spacing } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';

const MODE_OPTIONS: { value: ThemePreference; labelKey: string; icon: React.ReactNode }[] = [
  { value: 'light', labelKey: 'settings.appearance.light', icon: <SunIcon /> },
  { value: 'dark', labelKey: 'settings.appearance.dark', icon: <MoonIcon /> },
  { value: 'system', labelKey: 'settings.appearance.system', icon: <DesktopIcon /> },
];

const STYLE_OPTIONS: {
  value: VisualStyle;
  labelKey: string;
  descKey: string;
  defaultLabel: string;
  defaultDesc: string;
}[] = [
  {
    value: 'calm',
    labelKey: 'settings.appearance.styleCalm',
    descKey: 'settings.appearance.styleCalmDesc',
    defaultLabel: 'Calm (Soft)',
    defaultDesc: 'Subtle borders and soft shadows for low-glare comfort.',
  },
  {
    value: 'playful',
    labelKey: 'settings.appearance.stylePlayful',
    descKey: 'settings.appearance.stylePlayfulDesc',
    defaultLabel: 'Playful (Bold)',
    defaultDesc: 'Crisp outlines and bold offset shadows.',
  },
];

const ACCENT_OPTIONS: {
  value: AccentPalette;
  labelKey: string;
  defaultLabel: string;
  swatchLight: string;
  swatchDark: string;
}[] = [
  { value: 'teal', labelKey: 'settings.appearance.accents.teal', defaultLabel: 'Teal', swatchLight: '#4ECDC4', swatchDark: '#58B8B2' },
  { value: 'lavender', labelKey: 'settings.appearance.accents.lavender', defaultLabel: 'Lavender', swatchLight: '#A78BFA', swatchDark: '#ABA0E8' },
  { value: 'ocean', labelKey: 'settings.appearance.accents.ocean', defaultLabel: 'Ocean', swatchLight: '#38BDF8', swatchDark: '#56B4E9' },
  { value: 'sage', labelKey: 'settings.appearance.accents.sage', defaultLabel: 'Sage', swatchLight: '#6EE7B7', swatchDark: '#6EC4A3' },
  { value: 'amber', labelKey: 'settings.appearance.accents.amber', defaultLabel: 'Amber', swatchLight: '#FBBF24', swatchDark: '#E5B54D' },
];

const TEXT_SCALE_OPTIONS: { value: TextScale; labelKey: string; defaultLabel: string; sampleSize: string }[] = [
  { value: 'normal', labelKey: 'settings.appearance.textNormal', defaultLabel: 'Normal', sampleSize: '14px' },
  { value: 'large', labelKey: 'settings.appearance.textLarge', defaultLabel: 'Large', sampleSize: '16px' },
];

const sectionHeadingStyle: React.CSSProperties = {
  fontWeight: 600,
  marginBottom: spacing.xs,
  color: colors.ink,
};

export default function AppearanceSettingsCard() {
  const { t } = useTranslation();
  const {
    theme,
    resolvedTheme,
    setTheme,
    visualStyle,
    setVisualStyle,
    accent,
    setAccent,
    textScale,
    setTextScale,
    reducedMotion,
    setReducedMotion,
    resetAppearance,
  } = useTheme();

  const isCustomized =
    theme !== 'system' ||
    visualStyle !== DEFAULT_APPEARANCE.visualStyle ||
    accent !== DEFAULT_APPEARANCE.accent ||
    textScale !== DEFAULT_APPEARANCE.textScale ||
    reducedMotion !== DEFAULT_APPEARANCE.reducedMotion;

  const isDark = resolvedTheme === 'dark';

  return (
    <GumroadCard color="white" shadow="md" padding="lg" style={{ marginBottom: spacing.lg }}>
      <Flex align="start" justify="between" gap="3" wrap="wrap" mb="1">
        <Box>
          <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xxs }}>
            {t('settings.appearance.title')}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('settings.appearance.description')}
          </GumroadText>
        </Box>
        {isCustomized && (
          <GumroadButton
            variant="ghost"
            size="sm"
            onClick={resetAppearance}
            style={{ padding: '6px 12px', height: '32px' }}
          >
            <ResetIcon />
            {t('settings.appearance.reset', { defaultValue: 'Reset defaults' })}
          </GumroadButton>
        )}
      </Flex>

      {/* Live Preview Strip */}
      <Flex
        align="center"
        justify="between"
        gap="3"
        wrap="wrap"
        style={{
          marginTop: spacing.md,
          marginBottom: spacing.lg,
          padding: `${spacing.sm} ${spacing.md}`,
          borderRadius: radii.md,
          backgroundColor: colors.canvas,
          border: borders.default,
          boxShadow: shadows['card-sm'],
        }}
      >
        <Flex align="center" gap="2">
          <span
            aria-hidden="true"
            style={{
              width: '12px',
              height: '12px',
              borderRadius: radii.full,
              backgroundColor: colors.accent,
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          <GumroadText level="body-sm" as="span" style={{ fontWeight: 600 }}>
            {t('settings.appearance.previewLabel', { defaultValue: 'Live preview' })}
          </GumroadText>
        </Flex>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 12px',
            borderRadius: radii.pill,
            backgroundColor: colors['accent-soft'],
            color: colors.ink,
            border: `1px solid ${colors.accent}`,
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {t('settings.appearance.previewBadge', { defaultValue: 'Active theme' })}
        </span>
      </Flex>

      {/* 1. Color Mode */}
      <Box mb="5">
        <GumroadText level="body-sm" as="p" style={sectionHeadingStyle}>
          {t('settings.appearance.modeLabel', { defaultValue: 'Color mode' })}
        </GumroadText>
        <Flex gap="2" wrap="wrap" role="group" aria-label={t('settings.appearance.groupLabel')}>
          {MODE_OPTIONS.map((opt) => (
            <GumroadButton
              key={opt.value}
              variant={theme === opt.value ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setTheme(opt.value)}
              aria-pressed={theme === opt.value}
              style={{ borderRadius: radii.pill }}
            >
              <Flex align="center" gap="2">
                {opt.icon}
                {t(opt.labelKey)}
              </Flex>
            </GumroadButton>
          ))}
        </Flex>
      </Box>

      {/* 2. Visual Style Swatches */}
      <Box mb="5">
        <GumroadText level="body-sm" as="p" style={sectionHeadingStyle}>
          {t('settings.appearance.styleLabel', { defaultValue: 'Visual style' })}
        </GumroadText>
        <div
          role="group"
          aria-label={t('settings.appearance.styleGroupLabel', { defaultValue: 'Visual style preset' })}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: spacing.sm,
          }}
        >
          {STYLE_OPTIONS.map((opt) => {
            const selected = visualStyle === opt.value;
            const isCalmCard = opt.value === 'calm';
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setVisualStyle(opt.value)}
                aria-pressed={selected}
                style={{
                  textAlign: 'left',
                  padding: spacing.sm,
                  borderRadius: radii.md,
                  backgroundColor: selected ? colors['accent-soft'] : colors.canvas,
                  border: selected ? `2px solid ${colors.accent}` : borders.default,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: spacing.xs,
                  transition: 'border-color 150ms ease, background-color 150ms ease',
                }}
              >
                {/* Mini Visual Thumbnail */}
                <div
                  aria-hidden="true"
                  style={{
                    height: '44px',
                    borderRadius: radii.sm,
                    backgroundColor: colors.surface,
                    border: isCalmCard
                      ? `1px solid ${isDark ? '#2A303C' : '#D9D6C9'}`
                      : `2px solid ${isDark ? '#3A4252' : '#0A0A1A'}`,
                    boxShadow: isCalmCard
                      ? isDark
                        ? '0 3px 10px rgba(0,0,0,0.35)'
                        : '0 2px 8px rgba(10,10,26,0.07)'
                      : isDark
                        ? '4px 4px 0px #050608'
                        : '4px 4px 0px #0A0A1A',
                    padding: '8px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '58%' }}>
                    <span
                      style={{
                        height: '6px',
                        width: '75%',
                        borderRadius: radii.pill,
                        backgroundColor: colors.ink,
                        opacity: 0.75,
                      }}
                    />
                    <span
                      style={{
                        height: '5px',
                        width: '50%',
                        borderRadius: radii.pill,
                        backgroundColor: colors['ink-muted'],
                        opacity: 0.5,
                      }}
                    />
                  </div>
                  <span
                    style={{
                      width: '24px',
                      height: '14px',
                      borderRadius: radii.pill,
                      backgroundColor: colors.accent,
                      border: isCalmCard ? 'none' : `1.5px solid ${isDark ? '#050608' : '#0A0A1A'}`,
                    }}
                  />
                </div>

                <Flex align="center" justify="between" gap="2">
                  <GumroadText level="body-sm" as="span" style={{ fontWeight: 700, color: colors.ink }}>
                    {t(opt.labelKey, { defaultValue: opt.defaultLabel })}
                  </GumroadText>
                  {selected && (
                    <span
                      aria-hidden="true"
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: radii.full,
                        backgroundColor: colors.accent,
                        color: colors['accent-ink'],
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CheckIcon width={12} height={12} />
                    </span>
                  )}
                </Flex>
                <GumroadText level="caption" as="span" color={colors['ink-muted']} style={{ lineHeight: 1.4 }}>
                  {t(opt.descKey, { defaultValue: opt.defaultDesc })}
                </GumroadText>
              </button>
            );
          })}
        </div>
      </Box>

      {/* 3. Accent Palette Swatches */}
      <Box mb="5">
        <GumroadText level="body-sm" as="p" style={sectionHeadingStyle}>
          {t('settings.appearance.accentLabel', { defaultValue: 'Accent color' })}
        </GumroadText>
        <Flex
          gap="2"
          wrap="wrap"
          role="group"
          aria-label={t('settings.appearance.accentGroupLabel', { defaultValue: 'Accent color palette' })}
        >
          {ACCENT_OPTIONS.map((opt) => {
            const selected = accent === opt.value;
            const swatchColor = isDark ? opt.swatchDark : opt.swatchLight;
            const label = t(opt.labelKey, { defaultValue: opt.defaultLabel });
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAccent(opt.value)}
                aria-pressed={selected}
                aria-label={label}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 12px 6px 8px',
                  minHeight: '38px',
                  borderRadius: radii.pill,
                  backgroundColor: selected ? colors['accent-soft'] : colors.canvas,
                  border: selected ? `2px solid ${swatchColor}` : borders.default,
                  color: colors.ink,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-display)',
                  fontSize: '13px',
                  fontWeight: selected ? 700 : 500,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: radii.full,
                    backgroundColor: swatchColor,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#0A0A1A',
                    flexShrink: 0,
                  }}
                >
                  {selected && <CheckIcon width={12} height={12} />}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </Flex>
      </Box>

      {/* 4. Text Size & Reduced Motion */}
      <Flex direction="column" gap="3">
        <Flex
          align="center"
          justify="between"
          gap="3"
          wrap="wrap"
          style={{
            padding: spacing.sm,
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.canvas,
          }}
        >
          <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
            {t('settings.appearance.textScaleLabel', { defaultValue: 'Text size' })}
          </GumroadText>
          <Flex
            gap="2"
            role="group"
            aria-label={t('settings.appearance.textScaleGroupLabel', { defaultValue: 'Text size comfort' })}
          >
            {TEXT_SCALE_OPTIONS.map((opt) => (
              <GumroadButton
                key={opt.value}
                variant={textScale === opt.value ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setTextScale(opt.value)}
                aria-pressed={textScale === opt.value}
                style={{ borderRadius: radii.pill, fontSize: opt.sampleSize }}
              >
                {t(opt.labelKey, { defaultValue: opt.defaultLabel })}
              </GumroadButton>
            ))}
          </Flex>
        </Flex>

        <Flex
          align="center"
          justify="between"
          gap="3"
          style={{
            padding: spacing.sm,
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.canvas,
          }}
        >
          <Box>
            <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
              {t('settings.appearance.reducedMotionLabel', { defaultValue: 'Reduce motion' })}
            </GumroadText>
            <GumroadText level="caption" as="p" color={colors['ink-muted']}>
              {t('settings.appearance.reducedMotionDesc', {
                defaultValue: 'Minimizes animations and transitions for sensory comfort.',
              })}
            </GumroadText>
          </Box>
          <Switch
            checked={reducedMotion}
            onCheckedChange={setReducedMotion}
            aria-label={t('settings.appearance.reducedMotionLabel', { defaultValue: 'Reduce motion' })}
          />
        </Flex>
      </Flex>
    </GumroadCard>
  );
}
