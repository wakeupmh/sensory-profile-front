import React from 'react';
import { useTranslation } from 'react-i18next';
import { MoonIcon, SunIcon } from '@radix-ui/react-icons';
import { useOptionalTheme } from '../../context/ThemeContext';
import { borders, colors, fonts, radii, shadows } from '../../theme/tokens';

interface ThemeToggleButtonProps {
  showLabel?: boolean;
}

/**
 * 1-click Light / Dark mode toggle button using ThemeContext.
 * Safe when rendered outside <ThemeProvider> (returns null).
 */
const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({ showLabel = false }) => {
  const { t } = useTranslation();
  const themeCtx = useOptionalTheme();
  if (!themeCtx) return null;

  const isDark = themeCtx.resolvedTheme === 'dark';
  const label = isDark
    ? t('settings.appearance.switchToLight', { defaultValue: 'Switch to light mode' })
    : t('settings.appearance.switchToDark', { defaultValue: 'Switch to dark mode' });
  const shortLabel = isDark
    ? t('settings.appearance.light', { defaultValue: 'Light' })
    : t('settings.appearance.dark', { defaultValue: 'Dark' });

  return (
    <button
      type="button"
      onClick={() => themeCtx.setTheme(isDark ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className="press-in"
      style={{
        minWidth: '44px',
        minHeight: '44px',
        padding: showLabel ? '0 14px' : '0 10px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        border: borders.default,
        borderRadius: radii.pill,
        backgroundColor: colors.surface,
        color: colors.ink,
        boxShadow: shadows.button,
        fontFamily: fonts.display,
        fontSize: '13px',
        fontWeight: 600,
        cursor: 'pointer',
        flexShrink: 0,
      }}
    >
      {isDark ? (
        <SunIcon width={18} height={18} aria-hidden="true" />
      ) : (
        <MoonIcon width={18} height={18} aria-hidden="true" />
      )}
      {showLabel && <span>{shortLabel}</span>}
    </button>
  );
};

export default ThemeToggleButton;
