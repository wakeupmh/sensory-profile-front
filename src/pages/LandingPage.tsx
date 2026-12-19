import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { borders, colors, spacing, typography } from '../theme/tokens';
import { VelaLogo } from '../components/brand/VelaMark';
import { SKIES, waveSvg } from '../components/smart-forms/conversation/SkyVoyage';
import { dayPart } from '../components/smart-forms/conversation/companion';
import { useTheme } from '../context/ThemeContext';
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

const FEATURES = [
  { key: 'assessments', Icon: FileTextIcon },
  { key: 'anamneses', Icon: ClipboardIcon },
  { key: 'reports', Icon: FileIcon },
] as const;

const LandingPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuthContext();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const nowPart = dayPart(new Date());
  const sky = SKIES[isDark ? 'night' : nowPart === 'dawn' ? 'dawn' : 'day'];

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

  const cardBorder = borders.hairline;

  return (
    <Box style={{ backgroundColor: colors.canvas, minHeight: '100dvh', paddingTop: 'env(safe-area-inset-top, 0px)' }}>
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

      {/* Hero: under the sky of the hour */}
      <section
        className="vs-landing-hero"
        style={{
          background: sky.sky,
          '--color-ink': isDark ? '#EAECEF' : '#0A0A1A',
        } as React.CSSProperties}
      >
        <Box
          px={{ initial: '4', sm: '6', md: '8' }}
          py={{ initial: '7', md: '9' }}
          style={{ maxWidth: '760px', margin: '0 auto', textAlign: 'center', position: 'relative', zIndex: 1 }}
        >
          <Flex justify="center" mb="5">
            <VelaLogo size={40} alive name={t('brand.name')} />
          </Flex>
          <span
            style={{
              display: 'inline-block',
              padding: '6px 14px',
              borderRadius: '9999px',
              backgroundColor: colors.surface,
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
          <GumroadHeading level="display-lg" as="h1" style={{ marginBottom: spacing.md, color: isDark ? '#F3F0DC' : colors.ink }}>
            {t('landing.hero.title')}
          </GumroadHeading>
          <GumroadText
            level="body-lg"
            as="p"
            color={isDark ? '#D9DCEB' : colors.ink}
            style={{ marginBottom: spacing.xl }}
          >
            {t('landing.hero.description')}
          </GumroadText>
          <GumroadButton variant="primary" size="lg" onClick={handleStart}>
            {t('landing.hero.startCta')}
          </GumroadButton>
          <p style={{ marginTop: spacing.md, fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', color: isDark ? '#D9DCEB' : colors.ink, opacity: 0.75 }}>
            {t('landing.hero.badge')}
          </p>
        </Box>
        <div aria-hidden="true" className="vs-landing-sea" style={{ background: sky.sea }}>
          <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
        </div>
      </section>

      {/* Capability highlights */}
      <Box className="vs-landing-section" style={{ paddingBottom: 0 }}>
        <Flex gap="2" wrap="wrap" justify="center">
          {highlightKeys.map((key) => (
            <span
              key={key}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                backgroundColor: colors.surface,
                border: '1px solid var(--color-border-subtle)',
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

      {/* Features */}
      <Box className="vs-landing-section">
        <GumroadHeading level="display-sm" as="h2" style={{ textAlign: 'center', marginBottom: spacing.xl }}>
          {t('landing.features.title')}
        </GumroadHeading>
        <div className="vs-landing-features">
          {FEATURES.map(({ key, Icon }) => (
            <div key={key} className="vs-calm-card">
              <Flex direction="column" gap="4">
                <Box
                  style={{
                    width: '48px',
                    height: '48px',
                    background: colors['accent-soft'],
                    color: colors['accent-soft-ink'],
                    borderRadius: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon width={24} height={24} />
                </Box>
                <GumroadHeading level="title-lg" as="h3">
                  {t(`landing.features.${key}.title`)}
                </GumroadHeading>
                <GumroadText level="body-md" as="p" color={colors['ink-muted']}>
                  {t(`landing.features.${key}.description`)}
                </GumroadText>
              </Flex>
            </div>
          ))}
        </div>
      </Box>

      {/* Closing invitation */}
      <Box className="vs-landing-section">
        <div className="vs-calm-card vs-calm-card--cream" style={{ padding: '48px 24px' }}>
          <Flex direction="column" align="center" gap="4" style={{ textAlign: 'center' }}>
            <GumroadHeading level="display-sm" as="h2">
              {t('landing.cta.title')}
            </GumroadHeading>
            <GumroadText level="body-md" as="p" color={colors['ink-muted']} style={{ maxWidth: '500px' }}>
              {t('landing.cta.description')}
            </GumroadText>
            <GumroadButton variant="secondary" size="lg" onClick={handleStart}>
              <StarIcon aria-hidden="true" />
              {t('landing.cta.button')}
            </GumroadButton>
          </Flex>
        </div>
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
