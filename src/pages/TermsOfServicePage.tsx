import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { ArrowLeftIcon } from '../components/publicIcons';
import { colors, spacing, typography } from '../theme/tokens';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box mb="6">
      <GumroadHeading level="title-lg" as="h2" style={{ marginBottom: spacing.sm }}>
        {title}
      </GumroadHeading>
      <Box style={{ display: 'flex', flexDirection: 'column', gap: spacing.sm }}>{children}</Box>
    </Box>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <GumroadText level="body-md" as="p" style={{ lineHeight: 1.7 }}>
      {children}
    </GumroadText>
  );
}

export default function TermsOfServicePage() {
  const { t } = useTranslation();

  return (
    <Box style={{ minHeight: '100dvh', backgroundColor: colors.canvas }}>
      <Box
        style={{
          borderBottom: `2px solid ${colors.ink}`,
          padding: `${spacing.md} ${spacing.lg}`,
        }}
      >
        <Flex align="center" gap="4" style={{ maxWidth: '760px', margin: '0 auto' }}>
          <Link
            to="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              textDecoration: 'none',
              color: colors.ink,
              fontFamily: typography['nav-link'].font,
              fontWeight: 600,
              fontSize: typography['nav-link'].size,
              // Alvo de toque WCAG 2.2 SC 2.5.8 (>=24x24px CSS): o texto
              // sozinho renderiza ~21px de altura — o padding amplia a área
              // clicável sem mudar a fonte.
              minHeight: '24px',
              padding: '8px 4px',
              margin: '-8px -4px',
            }}
          >
            <ArrowLeftIcon />
            {t('brand.name')}
          </Link>
        </Flex>
      </Box>

      <Box style={{ maxWidth: '760px', margin: '0 auto', padding: `${spacing.xxl} ${spacing.lg}` }}>
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('legal.terms.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'], marginBottom: spacing.xl }}>
          {t('legal.terms.lastUpdated')}
        </GumroadText>

        <Section title={t('legal.terms.s1Title')}>
          <P>{t('legal.terms.s1Body')}</P>
        </Section>

        <Section title={t('legal.terms.s2Title')}>
          <P>{t('legal.terms.s2Body')}</P>
        </Section>

        <Section title={t('legal.terms.s3Title')}>
          <P>
            {t('legal.terms.s3BodyPrefix')}{' '}
            <Link to="/privacidade" style={{ color: colors.ink }}>
              {t('legal.terms.privacyLink')}
            </Link>
            .
          </P>
        </Section>

        <Section title={t('legal.terms.s4Title')}>
          <P>{t('legal.terms.s4Body')}</P>
        </Section>

        <Section title={t('legal.terms.s5Title')}>
          <P>{t('legal.terms.s5Body')}</P>
        </Section>

        <Section title={t('legal.terms.s6Title')}>
          <P>{t('legal.terms.s6Body')}</P>
        </Section>

        <Section title={t('legal.terms.s7Title')}>
          <P>
            {t('legal.terms.s7BodyPrefix')}{' '}
            <Link to="/privacidade" style={{ color: colors.ink }}>
              {t('legal.terms.privacyLink')}
            </Link>
            .
          </P>
        </Section>

        <Section title={t('legal.terms.s8Title')}>
          <P>{t('legal.terms.s8Body')}</P>
        </Section>

        <Section title={t('legal.terms.s9Title')}>
          <P>
            {t('legal.terms.s9Body')}{' '}
            <a href="mailto:contato@vela.app" style={{ color: colors.ink }}>
              contato@vela.app
            </a>
            .
          </P>
        </Section>
      </Box>
    </Box>
  );
}
