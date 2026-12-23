import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Box } from '@radix-ui/themes';
import { borders, colors, zIndex, typography } from '../theme/tokens';
import { PRIMARY_ITEMS, isNavItemActive } from './navConfig';
import type { NavItem } from './navConfig';
import { useMyChild } from '../hooks/useMyChild';
import { useCalmMode } from './calm/useCalmMode';

const BottomNav: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const calm = useCalmMode();

  const isActive = (item: NavItem) => isNavItemActive(location.pathname, item);
  const { child } = useMyChild();
  // "Modo dia difícil": só Início e Contar.
  const tabs = calm.active ? PRIMARY_ITEMS.filter((item) => !item.child) : PRIMARY_ITEMS;

  const tabStyle = (active: boolean): React.CSSProperties => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    textDecoration: 'none',
    color: colors.ink,
    opacity: active ? 1 : 0.72,
    padding: '8px 8px',
    borderRadius: '12px',
    background: 'transparent',
    transition: 'background 0.15s ease, color 0.15s ease',
    minWidth: '52px',
    minHeight: '52px',
    fontFamily: typography.caption.font,
    fontSize: '11px',
    fontWeight: 600,
    border: 'none',
    cursor: 'pointer',
  });

  return (
    <Box
      asChild
      position="fixed"
      bottom="0"
      left="0"
      right="0"
      style={{
        zIndex: zIndex.bottomNav,
        backgroundColor: colors.canvas,
        borderTop: borders.default,
        display: 'block',
      }}
      className="bottom-nav"
    >
      <nav aria-label={t('nav.bottomNavLabel')}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-around',
            alignItems: 'center',
            minHeight: 'calc(64px + env(safe-area-inset-bottom, 0px))',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            paddingLeft: '16px',
            paddingRight: '16px',
            maxWidth: '500px',
            margin: '0 auto',
          }}
        >
          {tabs.map((tab) => {
            const active = isActive(tab);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.path}
                to={tab.child && child ? `/children/${child.id}` : tab.path}
                data-nav={tab.child ? 'child' : undefined}
                style={tabStyle(active || Boolean(tab.main))}
                aria-current={active ? 'page' : undefined}
              >
                <span className={tab.main ? 'vela-nav-main' : active ? 'vela-nav-icon vela-nav-icon--on' : 'vela-nav-icon'} style={{ display: 'inline-flex' }}>
                  <Icon width={22} height={22} style={{ flexShrink: 0 }} />
                </span>
                <span className="vela-nav-label">{tab.child && child ? child.name.trim().split(/\s+/)[0] : t(tab.labelKey)}</span>
                {active && (
                  <svg className="vela-nav-wave" width="28" height="6" viewBox="0 0 28 6" aria-hidden="true" focusable="false">
                    <path d="M1 3 Q4.5 0.5 8 3 T15 3 T22 3 T27 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </Box>
  );
};

export default BottomNav;
