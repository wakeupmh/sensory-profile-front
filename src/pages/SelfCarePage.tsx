import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box } from '@radix-ui/themes';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, radii, spacing } from '../theme/tokens';

const TIPS = ['pause', 'breathe', 'ask', 'small', 'cvv'] as const;

/** Cuidar de você: general, non-medical tips for a tired carer. */
export default function SelfCarePage() {
  const { t } = useTranslation();
  return (
    <Box style={{ maxWidth: 640, marginInline: 'auto' }}>
      <GumroadHeading level="display-sm" as="h1">{t('selfCare.title')}</GumroadHeading>
      <GumroadText level="body-md" as="p" style={{ margin: `${spacing.xs} 0 ${spacing.lg}`, opacity: 0.8 }}>
        {t('selfCare.intro')}
      </GumroadText>
      <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.md }}>
        <Link to="/pausa?from=/cuidar-de-voce" style={{ color: colors.ink, fontWeight: 600 }}>{t('selfCare.pauseLink')}</Link>
      </GumroadText>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: spacing.sm }}>
        {TIPS.map((tip) => (
          <li key={tip} style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.xl, padding: spacing.md }}>
            <GumroadHeading level="title-sm" as="h2">{t(`selfCare.tips.${tip}.title`)}</GumroadHeading>
            <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.xxs }}>
              {t(`selfCare.tips.${tip}.text`)}
            </GumroadText>
            {tip === 'cvv' && (
              <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.xs }}>
                <a href="tel:188" style={{ color: colors.ink, fontWeight: 600 }}>{t('selfCare.tips.cvv.call')}</a>
                {' · '}
                <a href="https://cvv.org.br" target="_blank" rel="noopener noreferrer" style={{ color: colors.ink }}>cvv.org.br</a>
              </GumroadText>
            )}
          </li>
        ))}
      </ul>
      <GumroadText level="caption" as="p" style={{ marginTop: spacing.lg, opacity: 0.7 }}>
        {t('selfCare.note')}
      </GumroadText>
      <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.sm }}>
        <Link to="/settings/como-voce-esta" style={{ color: colors.ink }}>{t('selfCare.tideLink')}</Link>
      </GumroadText>
    </Box>
  );
}
