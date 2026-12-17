import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box, Container } from '@radix-ui/themes';
import Menu from './Menu';
import BottomNav from './BottomNav';
import DelegationBanner from './DelegationBanner';
import OfflineIndicator from './OfflineIndicator';
import VelaTour from './tour/VelaTour';
import HardDayMoment from './carer/HardDayMoment';
import CalmBanner from './calm/CalmBanner';
import LivingSea from './brand/LivingSea';
import { colors } from '../theme/tokens';

const Layout = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <Box className="vela-shell" style={{ minHeight: '100dvh', isolation: 'isolate', backgroundColor: colors.canvas, paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}>
      <LivingSea />
      <a href="#main-content" className="skip-link">
        {t('navExtra.skipToContent')}
      </a>
      <CalmBanner />
      <DelegationBanner />
      <Menu />
      <OfflineIndicator />
      <Container
        size="4"
        py="8"
        px={{ initial: '4', sm: '6', md: '8' }}
        style={{
          maxWidth: '1200px',
          marginInline: 'auto',
        }}
      >
        {/* outline suprimido: o alvo do skip link recebe foco programático,
            não precisa de anel em volta do conteúdo inteiro */}
        <main id="main-content" tabIndex={-1} className="vela-main" style={{ outline: 'none' }}>
          {/* Each screen arrives (soft rise) instead of snapping in. */}
          <div key={pathname} className="vela-page">
            <Outlet />
          </div>
        </main>
      </Container>
      <BottomNav />
      <VelaTour />
      <HardDayMoment />
    </Box>
  );
};

export default Layout;
