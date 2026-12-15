import React, { useId, useState } from 'react';
import { Box, Flex, Switch } from '@radix-ui/themes';
import {
  CheckIcon,
  DesktopIcon,
  MoonIcon,
  ResetIcon,
  SunIcon,
} from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { writeComfort, useComfort, type ComfortPrefs } from '../../utils/comfort';
import {
  DEFAULT_APPEARANCE,
  useTheme,
  type AccentPalette,
  type TextScale,
  type ThemePreference,
  type VisualStyle,
} from '../../context/ThemeContext';
import { borders, colors, radii, shadows, spacing } from '../../theme/tokens';
import SkyPreview from './SkyPreview';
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

const COMFORT_ROWS: { key: keyof ComfortPrefs; labelKey: string; descKey: string }[] = [
  { key: 'calmColors', labelKey: 'comfort.calmColors.label', descKey: 'comfort.calmColors.desc' },
  { key: 'silent', labelKey: 'comfort.silent.label', descKey: 'comfort.silent.desc' },
  { key: 'literal', labelKey: 'comfort.literal.label', descKey: 'comfort.literal.desc' },
];

const rowStyle: React.CSSProperties = {
  padding: spacing.sm,
  border: borders.default,
  borderRadius: radii.md,
  backgroundColor: colors.canvas,
};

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
  const comfort = useComfort();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreId = useId();

  const isCustomized =
    theme !== 'system' ||
    visualStyle !== DEFAULT_APPEARANCE.visualStyle ||
    accent !== DEFAULT_APPEARANCE.accent ||
    textScale !== DEFAULT_APPEARANCE.textScale ||
    reducedMotion !== DEFAULT_APPEARANCE.reducedMotion;

  const isDark = resolvedTheme === 'dark';
  const motionLabel = t('settings.appearance.reducedMotionLabel', { defaultValue: 'Reduce motion' });

  return (
    <section className="vs-calm-card" style={{ marginBottom: spacing.lg }} data-testid="appearance-card">
      <Flex align="start" justify="between" gap="3" wrap="wrap" mb="1">
        <Box>
          <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xxs }}>
            {t('simplifySettings.cardTitle', { defaultValue: 'Aparência e conforto' })}
          </GumroadHeading>
          <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
            {t('simplifySettings.cardDescription', { defaultValue: 'Tamanho do texto, tema e ajustes para ficar mais calmo.' })}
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
          <SkyPreview dark={isDark} bold={visualStyle === 'playful'} />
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

      <Flex direction="column" gap="3">
        {/* 1. Text size */}
        <Flex align="center" justify="between" gap="3" wrap="wrap" style={rowStyle}>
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

        {/* 2. Color mode */}
        <Box style={rowStyle}>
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
                  {opt.value === 'system' ? opt.icon : <SkyPreview dark={opt.value === 'dark'} width={28} height={20} />}
                  {t(opt.labelKey)}
                </Flex>
              </GumroadButton>
            ))}
          </Flex>
        </Box>

        {/* 3. Reduce motion (the only motion switch) */}
        <Flex align="center" justify="between" gap="3" style={rowStyle}>
          <Box>
            <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
              {motionLabel}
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
            aria-label={motionLabel}
          />
        </Flex>

        {/* 4-6. Comfort switches (stored on this device) */}
        {COMFORT_ROWS.map((row) => {
          const label = t(row.labelKey);
          return (
            <Flex key={row.key} align="center" justify="between" gap="3" style={rowStyle}>
              <Box>
                <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
                  {label}
                </GumroadText>
                <GumroadText level="caption" as="p" color={colors['ink-muted']}>
                  {t(row.descKey)}
                </GumroadText>
              </Box>
              <Switch
                checked={comfort[row.key]}
                onCheckedChange={(checked) => writeComfort({ [row.key]: checked })}
                aria-label={label}
              />
            </Flex>
          );
        })}
      </Flex>

      {/* Less common options, closed by default */}
      <Box mt="4">
        <button
          type="button"
          className="vela-text-action"
          aria-expanded={moreOpen}
          aria-controls={moreId}
          onClick={() => setMoreOpen((open) => !open)}
        >
          {t('simplifySettings.moreOptions', { defaultValue: 'Mais opções de aparência' })}
        </button>
        <div id={moreId} hidden={!moreOpen} style={{ marginTop: spacing.md }}>
          {/* 7. Visual Style Swatches */}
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
                  <SkyPreview dark={isDark} bold={!isCalmCard} width={44} height={28} />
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

          {/* 8. Accent Palette Swatches */}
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
                <SkyPreview dark={isDark} accent={swatchColor} width={40} height={26} />
                {selected && <CheckIcon aria-hidden="true" width={12} height={12} />}
                <span>{label}</span>
              </button>
            );
          })}
        </Flex>
      </Box>

        </div>
      </Box>
    </section>
  );
}
