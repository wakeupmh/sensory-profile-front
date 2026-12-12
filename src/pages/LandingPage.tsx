import { useNavigate, Link } from 'react-router-dom';
import { useState, useEffect, memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { borders, colors, shadows, spacing, typography } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import ThemeToggleButton from '../components/design-system/ThemeToggleButton';
import { useAuthContext } from '../context/AuthContext';
import { FileTextIcon, ClipboardIcon, FileIcon, StarIcon } from '../components/publicIcons';

// Alvo de toque das duas mensuras: WCAG 2.2 SC 2.5.8 pede >=24x24px CSS.
// O texto (13px/caption) sozinho renderiza ~19px de altura — o padding
// vertical/horizontal amplia a área clicável sem alterar a fonte, mantendo
// o visual neubrutalista (só texto, sem fundo/borda extra por padrão).
const footerLinkStyle: React.CSSProperties = {
  fontFamily: typography.caption.font,
  fontSize: typography.caption.size,
  color: colors.ink,
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: '24px',
  padding: '8px 4px',
  margin: '-8px -4px',
};

const HUB_EMOJIS = ['🌱', '🎙️', '🧠', '🤝', '📊'];
const HeroEmoji = memo(() => {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reducedMotion === 'true';
    if (prefersReduced) return;
    let swapTimeout: ReturnType<typeof setTimeout> | undefined;
    const cycle = setInterval(() => {
      if (document.documentElement.dataset.reducedMotion === 'true') return;
      setVisible(false);
      swapTimeout = setTimeout(() => {
        setIdx(i => (i + 1) % HUB_EMOJIS.length);
        setVisible(true);
      }, 300);
    }, 1600);
    return () => {
      clearInterval(cycle);
      if (swapTimeout) clearTimeout(swapTimeout);
    };
  }, []);
  return (
    <span
      aria-hidden="true"
      style={{
        fontSize: '56px',
        lineHeight: 1,
        display: 'block',
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.7)',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
      }}
    >
      {HUB_EMOJIS[idx]}
    </span>
  );
});

const LandingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuthContext();

  const handleStart = () => {
    if (session) navigate('/dashboard');
    else navigate('/sign-in');
  };

  const highlightKeys = [
    'dailyLogs',
    'voiceReports',
    'learnings',
    'assessments',
    'goals',
    'healthAndEducation',
    'careTeam',
    'consolidatedReports',
  ] as const;

  const cardBorder = borders.default;

  return (
    <Box style={{ backgroundColor: colors.canvas, minHeight: '100vh' }}>
      {/* Top Bar */}
      <Box
        asChild
        px={{ initial: '4', sm: '6', md: '8' }}
        py="4"
        style={{
          borderBottom: cardBorder,
          backgroundColor: colors.canvas,
        }}
      >
        <header>
          <Flex
            justify="between"
            align="center"
            gap="4"
            style={{ maxWidth: '1200px', margin: '0 auto' }}
          >
            <Link
              to="/"
              style={{
                textDecoration: 'none',
                fontFamily: typography['display-sm'].font,
                fontSize: '20px',
                fontWeight: 700,
                color: colors.ink,
                letterSpacing: '-0.02em',
              }}
            >
              {t('brand.name')}
            </Link>
            <Flex align="center" gap="3">
              <ThemeToggleButton />
              <GumroadButton variant="secondary" size="sm" onClick={handleStart}>
                {session ? t('nav.dashboard') : t('nav.signIn')}
              </GumroadButton>
            </Flex>
          </Flex>
        </header>
      </Box>

      {/* Hero */}
      <Box
        px={{ initial: '4', sm: '6', md: '8' }}
        py={{ initial: '6', md: '9' }}
        style={{ maxWidth: '1200px', margin: '0 auto' }}
      >
        <Flex
          direction={{ initial: 'column', md: 'row' }}
          gap="6"
          align="center"
          justify="between"
        >
          <Box style={{ flex: 1, maxWidth: '620px' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '6px 14px',
                borderRadius: '9999px',
                backgroundColor: colors['surface-cream'],
                border: cardBorder,
                fontFamily: typography['caption-uppercase'].font,
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: colors.ink,
                marginBottom: spacing.md,
              }}
            >
              {t('brand.tagline')}
            </span>
            <GumroadHeading level="display-lg" as="h1" style={{ marginBottom: spacing.md }}>
              {t('landing.hero.title')}
            </GumroadHeading>
            <GumroadText
              level="body-lg"
              as="p"
              color={colors['ink-muted']}
              style={{ marginBottom: spacing.xl }}
            >
              {t('landing.hero.description')}
            </GumroadText>
            <Flex gap="3" wrap="wrap">
              <GumroadButton variant="primary" size="lg" onClick={handleStart}>
                {t('landing.hero.startCta')}
              </GumroadButton>
              {!session && (
                <GumroadButton
                  variant="secondary"
                  size="lg"
                  onClick={() => navigate('/sign-in')}
                >
                  {t('nav.signIn')}
                </GumroadButton>
              )}
            </Flex>
          </Box>

          {/* Stacked cards illustration */}
          <Box
            style={{
              position: 'relative',
              width: '320px',
              height: '280px',
              flexShrink: 0,
            }}
            display={{ initial: 'none', md: 'block' }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '280px',
                height: '200px',
                background: colors['brand-yellow'],
                border: cardBorder,
                borderRadius: '20px',
                boxShadow: shadows.card,
                transform: 'rotate(-6deg)',
                zIndex: 1,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '30px',
                left: '20px',
                width: '280px',
                height: '200px',
                background: colors['brand-lavender'],
                border: cardBorder,
                borderRadius: '20px',
                boxShadow: shadows.card,
                transform: 'rotate(3deg)',
                zIndex: 2,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '60px',
                left: '40px',
                width: '280px',
                height: '200px',
                background: colors.accent,
                border: cardBorder,
                borderRadius: '20px',
                boxShadow: shadows.card,
                transform: 'rotate(-2deg)',
                zIndex: 3,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: typography['display-sm'].font,
                fontSize: typography['display-sm'].size,
                fontWeight: 700,
                color: colors['accent-ink'],
              }}
            >
              <Flex direction="column" align="center" gap="2">
                <HeroEmoji />
                <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', opacity: 0.8 }}>
                  {t('landing.hero.badge')}
                </span>
              </Flex>
            </div>
          </Box>
        </Flex>

        {/* Capability Highlights Strip */}
        <Flex gap="2" wrap="wrap" mt="7">
          {highlightKeys.map((key) => (
            <span
              key={key}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                backgroundColor: colors.surface,
                border: cardBorder,
                fontFamily: typography.caption.font,
                fontSize: '13px',
                fontWeight: 600,
                color: colors.ink,
              }}
            >
              {t(`landing.highlights.${key}`)}
            </span>
          ))}
        </Flex>
      </Box>

      {/* Feature Cards */}
      <Box
        px={{ initial: '4', sm: '6', md: '8' }}
        py={{ initial: '6', md: '9' }}
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        <GumroadHeading
          level="display-sm"
          as="h2"
          style={{ textAlign: 'center', marginBottom: spacing.xl }}
        >
          {t('landing.features.title')}
        </GumroadHeading>

        <Flex
          direction={{ initial: 'column', md: 'row' }}
          gap="5"
          justify="center"
        >
          <GumroadCard color="cyan" shadow="md" padding="xl" style={{ flex: 1 }}>
            <Flex direction="column" gap="4">
              <Box
                style={{
                  width: '48px',
                  height: '48px',
                  background: colors.canvas,
                  color: colors.ink,
                  border: cardBorder,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FileTextIcon width={24} height={24} />
              </Box>
              <GumroadHeading level="title-lg" as="h3">
                {t('landing.features.assessments.title')}
              </GumroadHeading>
              <GumroadText level="body-md" as="p">
                {t('landing.features.assessments.description')}
              </GumroadText>
            </Flex>
          </GumroadCard>

          <GumroadCard color="yellow" shadow="md" padding="xl" style={{ flex: 1 }}>
            <Flex direction="column" gap="4">
              <Box
                style={{
                  width: '48px',
                  height: '48px',
                  background: colors.canvas,
                  color: colors.ink,
                  border: cardBorder,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ClipboardIcon width={24} height={24} />
              </Box>
              <GumroadHeading level="title-lg" as="h3">
                {t('landing.features.anamneses.title')}
              </GumroadHeading>
              <GumroadText level="body-md" as="p">
                {t('landing.features.anamneses.description')}
              </GumroadText>
            </Flex>
          </GumroadCard>

          <GumroadCard color="salmon" shadow="md" padding="xl" style={{ flex: 1 }}>
            <Flex direction="column" gap="4">
              <Box
                style={{
                  width: '48px',
                  height: '48px',
                  background: colors.canvas,
                  color: colors.ink,
                  border: cardBorder,
                  borderRadius: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FileIcon width={24} height={24} />
              </Box>
              <GumroadHeading level="title-lg" as="h3">
                {t('landing.features.reports.title')}
              </GumroadHeading>
              <GumroadText level="body-md" as="p">
                {t('landing.features.reports.description')}
              </GumroadText>
            </Flex>
          </GumroadCard>
        </Flex>
      </Box>

      {/* CTA Band */}
      <Box
        px={{ initial: '4', sm: '6', md: '8' }}
        py={{ initial: '6', md: '9' }}
        style={{ maxWidth: '1200px', margin: '0 auto' }}
      >
        <GumroadCard color="yellow" shadow="lg" padding="xl">
          <Flex direction="column" align="center" gap="4" style={{ textAlign: 'center' }}>
            <GumroadHeading level="display-sm" as="h2">
              {t('landing.cta.title')}
            </GumroadHeading>
            <GumroadText level="body-md" as="p" style={{ maxWidth: '500px' }}>
              {t('landing.cta.description')}
            </GumroadText>
            <GumroadButton variant="primary" size="lg" onClick={handleStart}>
              <StarIcon aria-hidden="true" />
              {t('landing.cta.button')}
            </GumroadButton>
          </Flex>
        </GumroadCard>
      </Box>

      {/* Footer */}
      <Box
        px={{ initial: '4', sm: '6', md: '8' }}
        py="6"
        style={{
          borderTop: cardBorder,
          backgroundColor: colors.canvas,
          marginTop: spacing.xxl,
        }}
      >
        <Flex
          direction={{ initial: 'column', sm: 'row' }}
          justify="between"
          align="center"
          gap="4"
          style={{ maxWidth: '1200px', margin: '0 auto' }}
        >
          <GumroadText level="caption" as="p" color={colors['ink-muted']}>
            {t('landing.footer.copyright', { year: new Date().getFullYear(), brand: t('brand.name') })}
          </GumroadText>
          <Flex gap="4">
            <Link to="/termos" style={footerLinkStyle}>
              {t('landing.footer.terms')}
            </Link>
            <Link to="/privacidade" style={footerLinkStyle}>
              {t('landing.footer.privacy')}
            </Link>
          </Flex>
        </Flex>
      </Box>
    </Box>
  );
};

export default LandingPage;
