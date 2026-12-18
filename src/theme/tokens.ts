/**
 * Design Tokens for the Neurodivergent Care Hub
 * Supports Light/Dark modes, Calm (Soft) & Playful (Bold) visual styles,
 * and customizable accent palettes via CSS custom properties (src/index.css).
 */

// ─── Colors ───────────────────────────────────────────────
// Valores indiretos via CSS custom properties (ver src/index.css) — os
// tokens funcionam em style inline em toda a base e respondem ao tema,
// estilo visual e paleta de destaque definidos em :root[data-*].
export const colors = {
  canvas: 'var(--color-canvas)',
  ink: 'var(--color-ink)',
  'ink-on-brand': 'var(--color-ink-on-brand)',
  // Texto secundário com contraste AA garantido (substitui ink + opacity baixa)
  'ink-muted': 'var(--color-ink-muted)',
  surface: 'var(--color-card-surface)',
  'surface-cream': 'var(--color-surface-cream)',
  'surface-elevated': 'var(--color-surface-elevated)',

  border: 'var(--color-border)',
  'border-subtle': 'var(--color-border-subtle)',

  accent: 'var(--color-accent)',
  'accent-soft': 'var(--color-accent-soft)',
  'accent-ink': 'var(--color-accent-ink)',
  'accent-soft-ink': 'var(--color-accent-soft-ink)',

  'brand-cyan': 'var(--color-brand-cyan)',
  'brand-yellow': 'var(--color-brand-yellow)',
  'brand-salmon': 'var(--color-brand-salmon)',
  'brand-mint': 'var(--color-brand-mint)',
  'brand-lavender': 'var(--color-brand-lavender)',
  'brand-peach': 'var(--color-brand-peach)',

  success: 'var(--color-success)',
  warning: 'var(--color-warning)',
  error: 'var(--color-error)',
} as const;

// ─── Shadows ──────────────────────────────────────────────
export const shadows = {
  card: 'var(--shadow-card)',
  'card-hover': 'var(--shadow-card-hover)',
  'card-sm': 'var(--shadow-card-sm)',
  button: 'var(--shadow-button)',
  'button-active': 'var(--shadow-button-active)',
  input: 'var(--shadow-input)',
  none: 'none',
} as const;

// ─── Border Radius ────────────────────────────────────────
export const radii = {
  xs: '6px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  pill: '9999px',
  full: '50%',
} as const;

// ─── Spacing ──────────────────────────────────────────────
export const spacing = {
  xxs: '4px',
  xs: '8px',
  sm: '12px',
  md: '16px',
  lg: '24px',
  xl: '32px',
  xxl: '48px',
  section: '64px',
} as const;

// ─── Typography ───────────────────────────────────────────
export const fonts = {
  // UI text (buttons, labels, captions): the same family as the body.
  display: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  // Titles: a soft serif, warmer than a geometric sans.
  serif: "'Fraunces Variable', 'Iowan Old Style', Georgia, serif",
  body: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
} as const;

export const typography = {
  'display-xl': { size: '56px', weight: 700, lh: 1.05, ls: '-0.02em', font: fonts.serif },
  'display-lg': { size: '40px', weight: 700, lh: 1.1, ls: '-0.02em', font: fonts.serif },
  'display-md': { size: '32px', weight: 700, lh: 1.15, ls: '-0.01em', font: fonts.serif },
  'display-sm': { size: '24px', weight: 700, lh: 1.2, ls: '-0.01em', font: fonts.serif },
  'title-lg': { size: '20px', weight: 600, lh: 1.3, ls: '-0.01em', font: fonts.serif },
  'title-md': { size: '18px', weight: 600, lh: 1.35, ls: '0', font: fonts.serif },
  'title-sm': { size: '16px', weight: 600, lh: 1.4, ls: '0', font: fonts.display },
  'body-lg': { size: '18px', weight: 400, lh: 1.6, ls: '0', font: fonts.body },
  'body-md': { size: '16px', weight: 400, lh: 1.6, ls: '0', font: fonts.body },
  'body-sm': { size: '14px', weight: 400, lh: 1.55, ls: '0', font: fonts.body },
  caption: { size: '13px', weight: 500, lh: 1.4, ls: '0', font: fonts.display },
  'caption-uppercase': { size: '12px', weight: 600, lh: 1.4, ls: '0.08em', font: fonts.display },
  button: { size: '14px', weight: 600, lh: 1.0, ls: '0', font: fonts.display },
  'nav-link': { size: '14px', weight: 500, lh: 1.4, ls: '0', font: fonts.display },
} as const;

// ─── Borders ──────────────────────────────────────────────
export const borders = {
  default: 'var(--border-width, 2px) solid var(--color-border)',
  hairline: '1px solid var(--color-border-subtle)',
  thick: 'var(--border-width-thick, 3px) solid var(--color-border)',
} as const;

// ─── Shared Styles ───────────────────────────────────────
export const itemCardStyle: React.CSSProperties = {
  background: 'var(--color-card-surface)',
  border: 'var(--border-width, 2px) solid var(--color-border)',
  borderRadius: '10px',
  padding: '6px 12px',
};

// ─── Z-Index ──────────────────────────────────────────────
export const zIndex = {
  menu: 1000,
  bottomNav: 999,
  modal: 1100,
  toast: 1200,
} as const;

// ─── Motion ───────────────────────────────────────────────
export const motion = {
  duration: {
    instant: '80ms',
    fast: '120ms',
    base: '180ms',
    slow: '300ms',
    slower: '450ms',
  },
  easing: {
    standard: 'ease',
    out: 'ease-out',
    spring: 'cubic-bezier(0.16, 1, 0.3, 1)',
  },
} as const;

// ─── Helper: apply typography token to style object ───────
export function applyTypography(
  token: keyof typeof typography,
  extra?: React.CSSProperties
): React.CSSProperties {
  const t = typography[token];
  return {
    fontFamily: t.font,
    fontSize: t.size,
    fontWeight: t.weight,
    lineHeight: t.lh,
    letterSpacing: t.ls,
    ...extra,
  };
}

// Botão de 44px de altura (alvo de toque confortável no celular) e
// transparente, para envolver um controle visualmente menor (pílulas de
// filtro) sem mudar o desenho dele.
export const tapTargetStyle = {
  minHeight: '44px',
  padding: 0,
  border: 'none',
  background: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  cursor: 'pointer',
} as const;
