import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { colors, typography } from '../../theme/tokens';
import { useCalmMode } from '../calm/useCalmMode';

interface SituationsListProps {
  /** Chamado depois de cada toque (o menu "Mais" usa para fechar). */
  onNavigate?: () => void;
}

type Situation =
  | { id: string; to: string }
  | { id: 'hardDay'; to?: undefined };

// Ordem fixa: o que mais aparece primeiro.
const SITUATIONS: Situation[] = [
  { id: 'school', to: '/papeis/pacote?destino=escola' },
  { id: 'appointment', to: '/medical' },
  { id: 'denial', to: '/direitos' },
  { id: 'crisis', to: '/crise' },
  { id: 'handoff', to: '/diario?modo=turno' },
  { id: 'expiring', to: '/papeis/papelada' },
  { id: 'hardDay' },
];

const rowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: '2px',
  width: '100%',
  minHeight: '56px',
  padding: '12px 16px',
  borderRadius: '12px',
  border: 'none',
  background: 'transparent',
  color: colors.ink,
  textAlign: 'left',
  textDecoration: 'none',
  cursor: 'pointer',
  fontFamily: typography.caption.font,
};

const titleStyle: React.CSSProperties = { fontSize: '1rem', fontWeight: 700, color: colors.ink };
const hintStyle: React.CSSProperties = { fontSize: '0.85rem', fontWeight: 400, color: colors['ink-muted'] };

/** "O que você precisa agora?": atalhos grandes por situação, não por tela. */
export default function SituationsList({ onNavigate }: SituationsListProps) {
  const { t } = useTranslation();
  const calm = useCalmMode();

  const visible = SITUATIONS.filter((s) => !(s.id === 'hardDay' && calm.active));

  return (
    <section aria-labelledby="situations-heading" style={{ paddingBottom: '4px' }}>
      <h3
        id="situations-heading"
        style={{
          fontFamily: typography.caption.font,
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: colors['ink-muted'],
          padding: '8px 20px 2px',
          margin: 0,
        }}
      >
        {t('situations.sheet.needNow')}
      </h3>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {visible.map((situation) => {
          const title = t(`situations.items.${situation.id}.title`);
          const hint = t(`situations.items.${situation.id}.hint`);
          if (situation.to === undefined) {
            return (
              <li key={situation.id}>
                <button
                  type="button"
                  style={rowStyle}
                  onClick={() => {
                    calm.turnOn();
                    onNavigate?.();
                  }}
                >
                  <span style={titleStyle}>{title}</span>
                  <span style={hintStyle}>{hint}</span>
                </button>
              </li>
            );
          }
          return (
            <li key={situation.id}>
              <Link to={situation.to} style={rowStyle} onClick={() => onNavigate?.()}>
                <span style={titleStyle}>{title}</span>
                <span style={hintStyle}>{hint}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
