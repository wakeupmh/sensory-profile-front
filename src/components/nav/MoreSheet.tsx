import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Dialog from '@radix-ui/react-dialog';
import { ExitIcon, Cross2Icon, GearIcon, MagnifyingGlassIcon, ChevronDownIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../../context/AuthContext';
import { useSignOut } from '../../hooks/useSignOut';
import { borders, colors, zIndex, typography, shadows } from '../../theme/tokens';
import { isNavItemActive } from '../navConfig';
import type { NavGroup, NavItem } from '../navConfig';
import SituationsList from './SituationsList';

interface MoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSearch: () => void;
  groups: NavGroup[];
}

/** O menu do topo no celular: buscar, a situação de agora, todas as telas, configurações e sair. */
export default function MoreSheet({ open, onOpenChange, onSearch, groups }: MoreSheetProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const { session } = useAuthContext();
  const handleSignOut = useSignOut();
  const [allScreensOpen, setAllScreensOpen] = useState(false);
  const isActive = (item: NavItem) => isNavItemActive(location.pathname, item);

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

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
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
            top: 'calc(env(safe-area-inset-top, 0px) + 60px)',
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
            maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - 76px - env(safe-area-inset-bottom, 0px))',
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 12px 8px' }}>
            <Dialog.Title asChild>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: colors.ink }}>{t('childHub.menu')}</span>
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
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onSearch();
            }}
            style={moreItemStyle}
          >
            <MagnifyingGlassIcon width={20} height={20} />
            <span>{t('navExtra.search')}</span>
          </button>
          <SituationsList onNavigate={() => onOpenChange(false)} />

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
              {groups.map((group) => (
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
                  {group.items.filter((item) => item.path !== '/settings').map((item) => {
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
                        onClick={() => onOpenChange(false)}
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
          <Link to="/settings" style={moreItemStyle} onClick={() => onOpenChange(false)}>
            <GearIcon width={20} height={20} />
            <span>{t('nav.settings')}</span>
          </Link>
          {session && (
            <button
              type="button"
              onClick={() => { onOpenChange(false); handleSignOut(); }}
              style={{ ...moreItemStyle, color: colors.error }}
            >
              <ExitIcon width={20} height={20} />
              <span>{t('nav.signOut')}</span>
            </button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
