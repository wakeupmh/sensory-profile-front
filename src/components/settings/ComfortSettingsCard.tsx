import { Box, Flex, Switch } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { writeComfort, useComfort, type ComfortPrefs } from '../../utils/comfort';
import { borders, colors, radii, spacing } from '../../theme/tokens';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';

type ComfortKey = keyof ComfortPrefs;

const ROWS: { key: ComfortKey; labelKey: string; descKey: string }[] = [
  { key: 'calmColors', labelKey: 'comfort.calmColors.label', descKey: 'comfort.calmColors.desc' },
  { key: 'silent', labelKey: 'comfort.silent.label', descKey: 'comfort.silent.desc' },
  { key: 'literal', labelKey: 'comfort.literal.label', descKey: 'comfort.literal.desc' },
];

/** The reduce-motion switch lives in the Appearance card; scroll there and focus it. */
function goToReduceMotion(label: string): void {
  const target = Array.from(document.querySelectorAll<HTMLElement>('[role="switch"]')).find(
    (el) => el.getAttribute('aria-label') === label,
  );
  target?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  target?.focus();
}

/** "Conforto": three switches for a calmer app, kept on this device. */
export default function ComfortSettingsCard() {
  const { t } = useTranslation();
  const prefs = useComfort();
  const motionLabel = t('settings.appearance.reducedMotionLabel', { defaultValue: 'Reduce motion' });

  return (
    <section className="vs-calm-card" style={{ marginBottom: spacing.lg }} aria-label={t('comfort.title')} data-testid="comfort-card">
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xxs }}>
        {t('comfort.title')}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.md }}>
        {t('comfort.description')}
      </GumroadText>

      <Flex direction="column" gap="3">
        {ROWS.map((row) => {
          const label = t(row.labelKey);
          return (
            <Flex
              key={row.key}
              align="center"
              justify="between"
              gap="3"
              style={{ padding: spacing.sm, border: borders.default, borderRadius: radii.md, backgroundColor: colors.canvas }}
            >
              <Box>
                <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
                  {label}
                </GumroadText>
                <GumroadText level="caption" as="p" color={colors['ink-muted']}>
                  {t(row.descKey)}
                </GumroadText>
              </Box>
              <Switch
                checked={prefs[row.key]}
                onCheckedChange={(checked) => writeComfort({ [row.key]: checked })}
                aria-label={label}
              />
            </Flex>
          );
        })}
      </Flex>

      <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.md }}>
        {t('comfort.delivery')}
      </GumroadText>
      <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ marginTop: spacing.xxs }}>
        {t('comfort.motion')}{' '}
        <button type="button" className="vela-text-action" onClick={() => goToReduceMotion(motionLabel)}>
          {t('comfort.motionAction')}
        </button>
      </GumroadText>
    </section>
  );
}
