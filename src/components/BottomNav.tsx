import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Dialog from '@radix-ui/react-dialog';
import { useAuthContext } from '../context/AuthContext';
import { useSignOut } from '../hooks/useSignOut';
import { Box } from '@radix-ui/themes';
import { ExitIcon, DotsHorizontalIcon, Cross2Icon, MagnifyingGlassIcon, ChevronDownIcon } from '@radix-ui/react-icons';
import { borders, colors, zIndex, typography, shadows } from '../theme/tokens';
import GlobalSearch from './GlobalSearch';
import { useCareTeamCaseload } from '../hooks/useCareTeamCaseload';
import { useClinicMembership } from '../hooks/useClinicMembership';
import { PRIMARY_ITEMS, buildMoreGroups, isNavItemActive } from './navConfig';
import type { NavItem } from './navConfig';
import { useCalmMode } from './calm/useCalmMode';
import SituationsList from './nav/SituationsList';

const BottomNav: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { session } = useAuthContext();
  const hasCareTeamCaseload = useCareTeamCaseload();
  const belongsToClinic = useClinicMembership();
  const calm = useCalmMode();
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [allScreensOpen, setAllScreensOpen] = useState(false);

  const isActive = (item: NavItem) => isNavItemActive(location.pathname, item);

  const moreGroups = buildMoreGroups({ careTeam: hasCareTeamCaseload, clinics: belongsToClinic });

  // "Modo dia difícil": só Início e Mais.
  const tabs = calm.active ? PRIMARY_ITEMS.filter((item) => item.path === '/dashboard') : PRIMARY_ITEMS;

  const handleSignOut = useSignOut();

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

  const moreItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 20px',
    textDecoration: 'none',
    color: colors.ink,
    fontFamily: typography.caption.font,
    fontSize: '0.95rem',
    fontWeight: 600,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    width: '100%',
    borderRadius: '10px',
  };

  const isMoreActive = moreGroups.some((g) => g.items.some(isActive));

  return (
    <>
      <Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}>
        <Dialog.Portal>
          <Dialog.Overlay
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: zIndex.bottomNav + 1,
              background: 'rgba(0,0,0,0.3)',
            }}
          />
          <Dialog.Content
            aria-describedby={undefined}
            style={{
              position: 'fixed',
              bottom: '72px',
              left: '8px',
              right: '8px',
              zIndex: zIndex.bottomNav + 2,
              maxWidth: '400px',
              margin: '0 auto',
              background: colors.surface,
              border: borders.default,
              borderRadius: '16px',
              boxShadow: shadows.card,
              padding: '8px',
              maxHeight: 'calc(100dvh - 72px - 16px)',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 12px 8px' }}>
              <Dialog.Title asChild>
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: colors.ink }}>{t('nav.moreOptions')}</span>
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label={t('nav.close')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: colors.ink,
                    cursor: 'pointer',
                    padding: '4px',
                    minWidth: '44px',
                    minHeight: '44px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '10px',
                    margin: '-8px -8px -8px 0',
                  }}
                >
                  <Cross2Icon width={18} height={18} />
                </button>
              </Dialog.Close>
            </div>
            <SituationsList onNavigate={() => setMoreOpen(false)} />

            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                onClick={() => setAllScreensOpen((v) => !v)}
                aria-expanded={allScreensOpen}
                aria-controls="more-all-screens"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  minHeight: '44px',
                  padding: '8px 20px 2px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontFamily: typography.caption.font,
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: colors['ink-muted'],
                }}
              >
                <span>{t('situations.sheet.allScreens')}</span>
                <ChevronDownIcon
                  width={16}
                  height={16}
                  aria-hidden="true"
                  style={{ transform: allScreensOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }}
                />
              </button>
            </h3>

            {allScreensOpen && (
              <div id="more-all-screens">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setSearchOpen(true);
                  }}
                  style={moreItemStyle}
                >
                  <MagnifyingGlassIcon width={20} height={20} />
                  <span>{t('navExtra.search')}</span>
                </button>
                {moreGroups.map((group) => (
                  <div key={group.id} role="group" aria-labelledby={`more-${group.id}`}>
                    <div
                      id={`more-${group.id}`}
                      style={{
                        fontFamily: typography.caption.font,
                        fontSize: '11px',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: colors['ink-muted'],
                        padding: '8px 20px 2px',
                      }}
                    >
                      {t(group.labelKey)}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item);
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          style={{
                            ...moreItemStyle,
                            background: active ? colors.accent : 'transparent',
                            color: active ? colors['accent-ink'] : colors.ink,
                          }}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setMoreOpen(false)}
                        >
                          <Icon width={20} height={20} />
                          <span>{t(item.labelKey)}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
            {session && (
              <button
                type="button"
                onClick={() => { setMoreOpen(false); handleSignOut(); }}
                style={{ ...moreItemStyle, color: colors.error }}
              >
                <ExitIcon width={20} height={20} />
                <span>{t('nav.signOut')}</span>
              </button>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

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
                  to={tab.path}
                  style={tabStyle(active || Boolean(tab.main))}
                  aria-current={active ? 'page' : undefined}
                >
                  <span className={tab.main ? 'vela-nav-main' : active ? 'vela-nav-icon vela-nav-icon--on' : 'vela-nav-icon'} style={{ display: 'inline-flex' }}>
                    <Icon width={22} height={22} style={{ flexShrink: 0 }} />
                  </span>
                  <span>{t(tab.labelKey)}</span>
                  {active && (
                    <svg className="vela-nav-wave" width="28" height="6" viewBox="0 0 28 6" aria-hidden="true" focusable="false">
                      <path d="M1 3 Q4.5 0.5 8 3 T15 3 T22 3 T27 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  )}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              style={tabStyle(isMoreActive || moreOpen)}
              aria-expanded={moreOpen}
              aria-haspopup="dialog"
            >
              <DotsHorizontalIcon width={22} height={22} style={{ flexShrink: 0 }} />
              <span>{t('nav.more')}</span>
            </button>
          </div>
        </nav>
      </Box>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

export default BottomNav;
