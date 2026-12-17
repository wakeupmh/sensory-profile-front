import React from 'react';
import { Pencil1Icon } from '@radix-ui/react-icons';
import { colors, fonts, radii, spacing } from '../../../theme/tokens';
import GuideAvatar, { type GuideMood } from './GuideAvatar';

const bubbleBase: React.CSSProperties = {
  maxWidth: 'min(520px, 85%)',
  padding: '12px 16px',
  fontFamily: fonts.body,
  fontSize: '17px',
  lineHeight: 1.45,
  overflowWrap: 'anywhere',
};

interface GuideBubbleProps {
  children: React.ReactNode;
  /** Avatar shown only on the first bubble of a run, like a chat app. */
  showAvatar?: boolean;
  mood?: GuideMood;
  /** Secondary line under the main text (example, hint). */
  aside?: React.ReactNode;
  /** Quiet domain cue rendered above the main text. */
  eyebrow?: React.ReactNode;
  /** Extra controls under the bubble (listen, didn't understand…). */
  actions?: React.ReactNode;
  /** The live question: rendered bigger. */
  emphasis?: boolean;
  headingRef?: React.Ref<HTMLParagraphElement>;
}

export const GuideBubble: React.FC<GuideBubbleProps> = ({
  children,
  showAvatar = true,
  mood = 'idle',
  aside,
  eyebrow,
  actions,
  emphasis,
  headingRef,
}) => (
  <div className="vg-msg-in" style={{ display: 'flex', alignItems: 'flex-end', gap: spacing.xs }}>
    <span style={{ width: 40, flexShrink: 0 }}>{showAvatar && <GuideAvatar mood={mood} />}</span>
    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-start' }}>
      <div
        style={{
          ...bubbleBase,
          maxWidth: '100%',
          backgroundColor: colors.surface,
          color: colors.ink,
          border: `1px solid var(--color-border-subtle)`,
          borderRadius: `${radii.lg} ${radii.lg} ${radii.lg} 4px`,
          boxShadow: 'var(--shadow-card-sm)',
        }}
      >
        {eyebrow}
        <p
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          style={{
            margin: 0,
            outline: 'none',
            fontFamily: emphasis ? fonts.display : fonts.body,
            fontWeight: emphasis ? 700 : 400,
            fontSize: emphasis ? 'clamp(19px, 4.6vw, 22px)' : '17px',
            lineHeight: emphasis ? 1.3 : 1.45,
          }}
        >
          {children}
        </p>
        {aside && (
          <div style={{ marginTop: '6px', color: colors['ink-muted'], fontSize: '15px' }}>{aside}</div>
        )}
      </div>
      {actions && <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>{actions}</div>}
    </div>
  </div>
);

interface AnswerBubbleProps {
  children: React.ReactNode;
  /** Muted style for "skipped". */
  muted?: boolean;
  onEdit?: () => void;
  editLabel?: string;
}

/** The caregiver's reply, right-aligned. Tapping it reopens that question. */
export const AnswerBubble: React.FC<AnswerBubbleProps> = ({ children, muted, onEdit, editLabel }) => {
  const style: React.CSSProperties = {
    ...bubbleBase,
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    minHeight: '44px',
    border: muted ? `1.5px dashed var(--color-border)` : 'none',
    backgroundColor: muted ? 'transparent' : colors.accent,
    color: muted ? colors['ink-muted'] : 'var(--color-ink-on-brand, #0A0A1A)',
    fontWeight: 600,
    borderRadius: `${radii.lg} ${radii.lg} 4px ${radii.lg}`,
    cursor: onEdit ? 'pointer' : 'default',
    textAlign: 'left',
  };
  return (
    <div className="vg-reply-in" style={{ display: 'flex', justifyContent: 'flex-end' }}>
      {onEdit ? (
        <button type="button" onClick={onEdit} style={style} aria-label={editLabel ? `${editLabel}: ${String(children)}` : undefined}>
          <span>{children}</span>
          <Pencil1Icon aria-hidden="true" style={{ opacity: 0.6, flexShrink: 0 }} />
        </button>
      ) : (
        <div style={style}>{children}</div>
      )}
    </div>
  );
};

/** "Vela is typing…" — three bouncing dots. */
export const TypingDots: React.FC<{ label: string }> = ({ label }) => (
  <div style={{ display: 'flex', alignItems: 'flex-end', gap: spacing.xs }} role="status" aria-label={label}>
    <span style={{ width: 40, flexShrink: 0 }}>
      <GuideAvatar mood="thinking" />
    </span>
    <span
      style={{
        display: 'inline-flex',
        gap: '5px',
        padding: '14px 16px',
        backgroundColor: colors.surface,
        border: `1px solid var(--color-border-subtle)`,
        borderRadius: `${radii.lg} ${radii.lg} ${radii.lg} 4px`,
      }}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="vg-dot"
          style={{
            width: '8px',
            height: '8px',
            borderRadius: radii.pill,
            backgroundColor: colors['ink-muted'],
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </span>
  </div>
);
