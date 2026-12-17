import React from 'react';
import { colors, fonts, radii } from '../../../theme/tokens';
import type { SmartFormField } from '../../../types/smartForms';

export type DomainKind = 'sensory' | 'sleep' | 'routine' | 'medication' | 'feeding' | 'communication';
export type CueKind = DomainKind | 'morning' | 'evening' | 'yes' | 'no' | 'na';

const normalizeText = (text: string): string =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const DOMAIN_PATTERNS: Array<[DomainKind, RegExp]> = [
  [
    'sleep',
    /\b(sono|dorm\w*|noit\w*|acord\w*|pesadel\w*|sonec\w*|cama|sleep\w*|night\w*|bedtime|wake\w*|nap\w*)\b/,
  ],
  [
    'medication',
    /\b(remedi\w*|medic\w*|dose\w*|terap\w*|saude|alerg\w*|tratament\w*|medicine\w*|drug\w*|therapy|doctor|health|allerg\w*)\b/,
  ],
  [
    'sensory',
    /\b(som|sons|barulh\w*|ouvid\w*|ruid\w*|luz\w*|clarid\w*|toque\w*|textur\w*|cheir\w*|odor\w*|sensor\w*|tatil|auditiv\w*|visual|sound\w*|noise\w*|loud|light\w*|touch\w*|texture\w*|smell\w*|sensory)\b/,
  ],
  [
    'feeding',
    /\b(aliment\w*|comid\w*|comer|refeic\w*|apetit\w*|seletiv\w*|mastig\w*|food\w*|eat\w*|meal\w*|appetite|feed\w*)\b/,
  ],
  [
    'routine',
    /\b(rotin\w*|horari\w*|transic\w*|banho|escol\w*|manha|tarde|casa|passei\w*|routine\w*|schedule\w*|transition\w*|school\w*|bath|home)\b/,
  ],
  [
    'communication',
    /\b(fala\w*|comunic\w*|humor|chor\w*|crise\w*|brinc\w*|amig\w*|emoc\w*|social|gesto\w*|speech|communicat\w*|mood|meltdown\w*|play\w*|social|emotion\w*)\b/,
  ],
];

const OPTION_EXTRA_PATTERNS: Array<[CueKind, RegExp]> = [
  ['morning', /\b(manha|amanhec\w*|cedo|morning|sunrise)\b/],
  ['evening', /\b(noit\w*|madrugad\w*|anoitec\w*|evening|night|bedtime)\b/],
];

const TINT_VAR: Record<CueKind, string> = {
  sensory: 'var(--color-brand-cyan)',
  sleep: 'var(--color-brand-lavender)',
  routine: 'var(--color-brand-yellow)',
  medication: 'var(--color-brand-mint)',
  feeding: 'var(--color-brand-peach)',
  communication: 'var(--color-brand-salmon)',
  morning: 'var(--color-brand-yellow)',
  evening: 'var(--color-brand-lavender)',
  yes: 'var(--color-brand-mint)',
  no: 'var(--color-brand-salmon)',
  na: 'var(--color-border)',
};

/** Detects the caregiver-friendly care domain for a question, if any. */
export function detectFieldDomain(field: Pick<SmartFormField, 'id' | 'label' | 'plainQuestion'>, sectionTitle?: string): DomainKind | null {
  const haystack = normalizeText([field.plainQuestion, field.label, sectionTitle, field.id].filter(Boolean).join(' '));
  for (const [kind, re] of DOMAIN_PATTERNS) {
    if (re.test(haystack)) return kind;
  }
  return null;
}

/** Detects a quick-scan visual cue for an individual choice option. */
export function detectOptionCue(label: string, value?: string): CueKind | null {
  const text = normalizeText(`${label} ${value ?? ''}`.trim());
  if (!text) return null;
  for (const [kind, re] of OPTION_EXTRA_PATTERNS) {
    if (re.test(text)) return kind;
  }
  for (const [kind, re] of DOMAIN_PATTERNS) {
    if (re.test(text)) return kind;
  }
  return null;
}

/** Minimal warm-notebook line icon for each care domain or option cue. */
export const DomainIcon: React.FC<{ kind: CueKind; size?: number }> = ({ kind, size = 15 }) => {
  const common: React.SVGProps<SVGSVGElement> = {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (kind) {
    case 'sensory':
      // Soft sound / sensory waves
      return (
        <svg {...common}>
          <path d="M2.5 8h1.5l2.5-2.5v5L4 8H2.5z" />
          <path d="M9.5 5.5a3.5 3.5 0 0 1 0 5" />
          <path d="M11.8 3.6a6.2 6.2 0 0 1 0 8.8" />
        </svg>
      );
    case 'sleep':
    case 'evening':
      // Calm crescent moon
      return (
        <svg {...common}>
          <path d="M12.5 9.8A5 5 0 0 1 6.2 3.5a5 5 0 1 0 6.3 6.3z" />
        </svg>
      );
    case 'routine':
    case 'morning':
      // Warm sun / daily rhythm
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.6" />
          <path d="M8 2v1.4M8 12.6V14M2 8h1.4M12.6 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" />
        </svg>
      );
    case 'medication':
      // Gentle care cross / capsule
      return (
        <svg {...common}>
          <rect x="2.5" y="2.5" width="11" height="11" rx="3" />
          <path d="M8 5.2v5.6M5.2 8h5.6" />
        </svg>
      );
    case 'feeding':
      // Warm bowl / leaf
      return (
        <svg {...common}>
          <path d="M2.5 8h11a5.5 5.5 0 0 1-11 0z" />
          <path d="M6 13.5h4M8 5.2c0-1.5 1.2-2.7 2.8-2.7-.2 1.6-1.3 2.7-2.8 2.7z" />
        </svg>
      );
    case 'communication':
      // Warm speech bubble
      return (
        <svg {...common}>
          <path d="M3 7.5a5 4.5 0 1 1 2.2 3.7L2.8 13l.8-2.5A4.4 4.4 0 0 1 3 7.5z" />
        </svg>
      );
    case 'yes':
      return (
        <svg {...common}>
          <path d="M3.2 8.4l3 3 6.6-6.8" />
        </svg>
      );
    case 'no':
      return (
        <svg {...common}>
          <path d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" />
        </svg>
      );
    case 'na':
      return (
        <svg {...common}>
          <path d="M3.5 8h9" />
        </svg>
      );
  }
};

/** Small tinted visual badge placed inside a choice chip for 1-second scanning. */
export const DomainBadge: React.FC<{ kind: CueKind; selected?: boolean }> = ({ kind, selected = false }) => (
  <span
    aria-hidden="true"
    data-cue={kind}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '26px',
      height: '26px',
      borderRadius: radii.sm,
      flexShrink: 0,
      backgroundColor: selected
        ? 'color-mix(in srgb, var(--color-accent) 22%, transparent)'
        : `color-mix(in srgb, ${TINT_VAR[kind]} 24%, transparent)`,
      color: colors.ink,
    }}
  >
    <DomainIcon kind={kind} size={15} />
  </span>
);

/** Quiet eyebrow pill shown on the live question bubble to orient the caregiver. */
export const DomainEyebrow: React.FC<{ domain: DomainKind; label: string }> = ({ domain, label }) => (
  <span
    data-domain-cue={domain}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      padding: '3px 10px 3px 6px',
      borderRadius: radii.pill,
      backgroundColor: `color-mix(in srgb, ${TINT_VAR[domain]} 22%, transparent)`,
      color: colors.ink,
      fontFamily: fonts.display,
      fontSize: '12px',
      fontWeight: 600,
      letterSpacing: '0.01em',
      marginBottom: '6px',
    }}
  >
    <DomainIcon kind={domain} size={13} />
    {label}
  </span>
);
