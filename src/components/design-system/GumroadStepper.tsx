import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { colors, fonts, borders, shadows } from '../../theme/tokens';

export interface StepItem {
  key: string;
  label: string;
}

interface GumroadStepperProps {
  steps: StepItem[];
  current: number;
  completed: Set<number>;
  onStepClick?: (index: number) => void;
}

const CONDENSED_THRESHOLD = 7;

const GumroadStepper: React.FC<GumroadStepperProps> = ({
  steps,
  current,
  completed,
  onStepClick,
}) => {
  const { t } = useTranslation();
  const isCondensed = steps.length > CONDENSED_THRESHOLD;

  return (
    <>
      {/* Mobile: compact pill label */}
      <div
        style={{
          display: 'none',
          fontFamily: fonts.display,
          fontSize: '14px',
          fontWeight: 600,
          color: colors['ink-on-brand'],
          padding: '8px 16px',
          background: colors['brand-cyan'],
          border: borders.default,
          borderRadius: '9999px',
          boxShadow: shadows.button,
          marginBottom: '20px',
        }}
        className="stepper-mobile"
        role="status"
      >
        {t('cDesignSystem.stepOfLabel', { current: current + 1, total: steps.length, label: steps[current]?.label })}
      </div>

      {/* Desktop: full stepper (≤7 steps) */}
      {!isCondensed && (
        <div
          className="stepper-desktop"
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            position: 'relative',
            marginBottom: '28px',
            padding: '20px 16px 16px',
            background: colors.surface,
            border: borders.default,
            borderRadius: '16px',
            boxShadow: shadows.card,
          }}
        >
          {/* Background connector line */}
          <div
            style={{
              position: 'absolute',
              top: '36px',
              left: '48px',
              right: '48px',
              height: '2px',
              background: colors.ink,
              zIndex: 0,
            }}
          />

          {steps.map((step, i) => {
            const isCompleted = completed.has(i);
            const isCurrent = i === current;
            const isClickable = onStepClick && (isCompleted || isCurrent);
            const Tag = isClickable ? 'button' : 'div';

            let circleStyle: React.CSSProperties = {
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: borders.default,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: fonts.display,
              fontSize: '13px',
              fontWeight: 700,
              position: 'relative',
              zIndex: 1,
              cursor: isClickable ? 'pointer' : 'default',
              transition: 'transform 0.1s, box-shadow 0.1s',
            };

            if (isCurrent) {
              circleStyle = {
                ...circleStyle,
                background: colors['brand-cyan'],
                color: colors['ink-on-brand'],
                boxShadow: `0 0 0 4px ${colors.surface}, 0 0 0 6px ${colors.ink}`,
              };
            } else if (isCompleted) {
              circleStyle = {
                ...circleStyle,
                background: colors['brand-cyan'],
                color: colors['ink-on-brand'],
                boxShadow: shadows['card-sm'],
              };
            } else {
              circleStyle = {
                ...circleStyle,
                background: colors.surface,
                color: colors.ink,
              };
            }

            return (
              <div
                key={step.key}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                  flex: 1,
                }}
              >
                <Tag
                  {...(isClickable
                    ? { type: 'button' as const, onClick: () => onStepClick!(i), 'aria-label': t('cDesignSystem.goToStep', { number: i + 1, label: step.label }) }
                    : {})}
                  aria-current={isCurrent ? 'step' : undefined}
                  style={{ ...circleStyle, padding: 0, ...(isClickable ? { background: circleStyle.background } : {}) }}
                  title={step.label}
                >
                  {isCompleted && !isCurrent ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                      <path
                        d="M2.5 7L5.5 10L11.5 4"
                        stroke="var(--color-ink-on-brand)"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <span>{i + 1}</span>
                  )}
                </Tag>
                <span
                  style={{
                    fontFamily: fonts.display,
                    fontSize: '12px',
                    fontWeight: isCurrent ? 700 : 500,
                    color: isCurrent || isCompleted ? colors.ink : colors['ink-muted'],
                    textAlign: 'center',
                    lineHeight: 1.3,
                    maxWidth: '80px',
                  }}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Desktop: condensed dot stepper (>7 steps) */}
      {isCondensed && (
        <div
          className="stepper-desktop"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '28px',
            padding: '16px 20px',
            background: colors.surface,
            border: borders.default,
            borderRadius: '16px',
            boxShadow: shadows.card,
          }}
        >
          {/* Dot row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              width: '100%',
            }}
          >
            {/* Connector line behind dots */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '16px',
                right: '16px',
                height: '2px',
                background: colors.ink,
                transform: 'translateY(-50%)',
                zIndex: 0,
              }}
            />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                position: 'relative',
                zIndex: 1,
              }}
            >
              {steps.map((step, i) => {
                const isCompleted = completed.has(i);
                const isCurrent = i === current;
                const isClickable = onStepClick && (isCompleted || isCurrent);

                let dotStyle: React.CSSProperties = {
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  border: borders.default,
                  flexShrink: 0,
                  transition: 'transform 0.1s',
                  boxSizing: 'border-box',
                };

                if (isCurrent) {
                  // Cyan fill + 2px surface inner ring effect via box-shadow
                  dotStyle = {
                    ...dotStyle,
                    background: colors['brand-cyan'],
                    boxShadow: `0 0 0 2px ${colors['brand-cyan']}, 0 0 0 4px ${colors.surface}, 0 0 0 6px ${colors.ink}`,
                    border: `2px solid ${colors.ink}`,
                  };
                } else if (isCompleted) {
                  dotStyle = {
                    ...dotStyle,
                    background: colors['brand-cyan'],
                  };
                } else {
                  dotStyle = {
                    ...dotStyle,
                    background: colors.canvas,
                  };
                }

                return (
                  isClickable ? (
                    <button
                      key={step.key}
                      type="button"
                      style={{
                        width: '28px',
                        height: '28px',
                        padding: 0,
                        border: 'none',
                        background: 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                      onClick={() => onStepClick!(i)}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={t('cDesignSystem.goToStep', { number: i + 1, label: step.label })}
                      title={`${i + 1}. ${step.label}`}
                    >
                      <span style={dotStyle} aria-hidden="true" />
                    </button>
                  ) : (
                    <div
                      key={step.key}
                      style={{
                        width: '28px',
                        height: '28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                      role="img"
                      aria-label={`${i + 1}. ${step.label}`}
                      title={`${i + 1}. ${step.label}`}
                    >
                      <span style={dotStyle} aria-hidden="true" />
                    </div>
                  )
                );
              })}
            </div>
          </div>

          {/* Current step label */}
          <div style={{ textAlign: 'center', fontFamily: fonts.display }}>
            <div style={{ fontSize: '11px', fontWeight: 500, color: colors['ink-muted'], marginBottom: '2px' }}>
              {t('cDesignSystem.stepOf', { current: current + 1, total: steps.length })}
            </div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: colors.ink }}>
              {steps[current]?.label}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 640px) {
          .stepper-mobile { display: flex !important; align-items: center; gap: 8px; }
          .stepper-desktop { display: none !important; }
        }
      `}</style>
    </>
  );
};

export default GumroadStepper;
