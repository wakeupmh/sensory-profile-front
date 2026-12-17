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

export default function PrivacyPolicyPage() {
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
          {t('legal.privacy.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'], marginBottom: spacing.xl }}>
          {t('legal.privacy.lastUpdated')}
        </GumroadText>

        <Section title={t('legal.privacy.s1Title')}>
          <P>{t('legal.privacy.s1Body')}</P>
        </Section>

        <Section title={t('legal.privacy.s2Title')}>
          <P>{t('legal.privacy.s2Body')}</P>
        </Section>

        <Section title={t('legal.privacy.s3Title')}>
          <P>
            <strong>{t('legal.privacy.s3AccountLabel')}</strong> {t('legal.privacy.s3AccountBody')}
          </P>
          <P>
            <strong>{t('legal.privacy.s3ChildLabel')}</strong> {t('legal.privacy.s3ChildBody')}
          </P>
          <P>
            <strong>{t('legal.privacy.s3TechLabel')}</strong> {t('legal.privacy.s3TechBody')}
          </P>
        </Section>

        <Section title={t('legal.privacy.s4Title')}>
          <P>{t('legal.privacy.s4Body1')}</P>
          <P>{t('legal.privacy.s4Body2')}</P>
        </Section>

        <Section title={t('legal.privacy.s5Title')}>
          <P>{t('legal.privacy.s5Intro')}</P>
          <P>
            <strong>Supabase</strong> — {t('legal.privacy.s5Supabase')}
          </P>
          <P>
            <strong>Amazon Web Services (AWS)</strong> — {t('legal.privacy.s5Aws')}
          </P>
          <P>
            <strong>Google Fonts</strong> — {t('legal.privacy.s5Fonts')}
          </P>
          <P>
            <strong>Sentry</strong> — {t('legal.privacy.s5Sentry')}
          </P>
          <P>{t('legal.privacy.s5Sharing')}</P>
        </Section>

        <Section title={t('legal.privacy.s6Title')}>
          <P>{t('legal.privacy.s6Body')}</P>
        </Section>

        <Section title={t('legal.privacy.s7Title')}>
          <P>{t('legal.privacy.s7Intro')}</P>
          <P>
            <strong>{t('legal.privacy.s7AccessLabel')}</strong> — {t('legal.privacy.s7AccessBody')}
          </P>
          <P>
            <strong>{t('legal.privacy.s7ExportLabel')}</strong> — {t('legal.privacy.s7ExportBody')}
          </P>
          <P>
            <strong>{t('legal.privacy.s7DeleteLabel')}</strong> — {t('legal.privacy.s7DeleteBody')}
          </P>
          <P>
            <strong>{t('legal.privacy.s7RevokeLabel')}</strong> — {t('legal.privacy.s7RevokeBody')}
          </P>
        </Section>

        <Section title={t('legal.privacy.s8Title')}>
          <P>{t('legal.privacy.s8Body')}</P>
        </Section>

        <Section title={t('legal.privacy.s9Title')}>
          <P>{t('legal.privacy.s9Body')}</P>
        </Section>

        <Section title={t('legal.privacy.s10Title')}>
          <P>
            {t('legal.privacy.s10Body')}{' '}
            <a href="mailto:privacidade@vela.app" style={{ color: colors.ink }}>
              privacidade@vela.app
            </a>
            .
          </P>
        </Section>
      </Box>
    </Box>
  );
}
