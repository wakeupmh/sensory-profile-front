import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Box } from '@radix-ui/themes';
import { colors, shadows, radii, fonts } from '../../theme/tokens';
import { useOptionalTheme } from '../../context/ThemeContext';
import type { ChildData } from '../../services/api';
import { NoChildrenPrompt } from './NoChildrenPrompt';

const CHEVRON_LIGHT =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16' fill='none'><path d='M4 6l4 4 4-4' stroke='%230A0A1A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>";
const CHEVRON_DARK =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16' fill='none'><path d='M4 6l4 4 4-4' stroke='%23F1F0E9' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>";

interface ChildSelectorProps {
  children: ChildData[];
  selectedChildId: string;
  onChange: (childId: string) => void;
  emptyLabel?: string;
  loading?: boolean;
}

export function ChildSelector({ children, selectedChildId, onChange, emptyLabel, loading }: ChildSelectorProps) {
  const { t } = useTranslation();
  const isDark = (useOptionalTheme()?.resolvedTheme ?? 'light') === 'dark';
  const selectId = useId();
  if (loading) return null;
  if (children.length === 0) return <NoChildrenPrompt />;
  // One child: nothing to choose. Show whose page this is, quietly, instead
  // of a filter that only ever has one answer.
  if (children.length === 1) {
    const only = children[0];
    return (
      <Box mb="4">
        <p
          className="child-presence"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', margin: 0, fontFamily: fonts.display, fontSize: '15px', fontWeight: 600, color: colors.ink }}
        >
          <span
            aria-hidden="true"
            style={{ width: 30, height: 30, borderRadius: '50%', background: colors['accent-soft'], border: `2px solid ${colors.accent}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700 }}
          >
            {only.name.trim().charAt(0).toUpperCase()}
          </span>
          {only.name}
        </p>
      </Box>
    );
  }
  return (
    <Box mb="4">
      {/* Visível apenas para leitores de tela: o filtro por criança é o
          controle mais importante destas páginas, mas seu visual (borda +
          opções) já comunica o propósito para quem enxerga a tela. */}
      <label htmlFor={selectId} className="sr-only">
        {t('cDomain.selectChild')}
      </label>
      <select
        id={selectId}
        className="gumroad-select"
        value={selectedChildId}
        onChange={(e) => onChange(e.target.value)}
        style={{
          height: '44px',
          padding: '0 36px 0 12px',
          backgroundColor: colors.surface,
          border: `2px solid ${colors.ink}`,
          borderRadius: radii.md,
          fontFamily: fonts.display,
          fontSize: '14px',
          fontWeight: 500,
          color: colors.ink,
          cursor: 'pointer',
          boxShadow: shadows['card-sm'],
          minWidth: '200px',
          appearance: 'none',
          WebkitAppearance: 'none',
          MozAppearance: 'none',
          backgroundImage: `url("${isDark ? CHEVRON_DARK : CHEVRON_LIGHT}")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right 12px center',
        }}
      >
        <option value="">{emptyLabel ?? t('cDomain.allChildren')}</option>
        {children.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Box>
  );
}
