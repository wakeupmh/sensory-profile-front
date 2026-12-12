import * as React from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon, ChevronUpIcon } from '@radix-ui/react-icons';
import { colors, fonts, borders, shadows, radii } from '../../theme/tokens';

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const isCondensed = steps.length > CONDENSED_THRESHOLD;
  const hasNavigableSteps = Boolean(onStepClick && steps.some((_, i) => completed.has(i) || i === current));

  return (
    <>
      {/* Mobile: interactive step pill + collapsible jump menu */}
      <div className="stepper-mobile" style={{ display: 'none', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
        <button
          type="button"
          onClick={() => hasNavigableSteps && setMobileOpen((prev) => !prev)}
          aria-expanded={hasNavigableSteps ? mobileOpen : undefined}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            width: '100%',
            minHeight: '44px',
            fontFamily: fonts.display,
            fontSize: '14px',
            fontWeight: 600,
            color: colors['accent-ink'],
            padding: '10px 16px',
            background: colors.accent,
            border: borders.default,
            borderRadius: radii.pill,
            boxShadow: shadows.button,
            cursor: hasNavigableSteps ? 'pointer' : 'default',
            textAlign: 'left',
          }}
        >
          <span>{t('cDesignSystem.stepOfLabel', { current: current + 1, total: steps.length, label: steps[current]?.label })}</span>
          {hasNavigableSteps && (
            mobileOpen ? <ChevronUpIcon width={16} height={16} aria-hidden="true" /> : <ChevronDownIcon width={16} height={16} aria-hidden="true" />
          )}
        </button>

        {mobileOpen && onStepClick && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              padding: '12px',
              background: colors.surface,
              border: borders.default,
              borderRadius: radii.lg,
              boxShadow: shadows['card-sm'],
            }}
          >
            {steps.map((step, i) => {
              const isCompleted = completed.has(i);
              const isCurrent = i === current;
              const isClickable = isCompleted || isCurrent;
              return (
                <button
                  key={step.key}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => {
                    if (!isClickable) return;
                    onStepClick(i);
                    setMobileOpen(false);
                  }}
                  style={{
                    minHeight: '36px',
                    padding: '6px 12px',
                    borderRadius: radii.pill,
                    border: borders.default,
                    fontFamily: fonts.display,
                    fontSize: '12px',
                    fontWeight: isCurrent ? 700 : 600,
                    background: isCurrent
                      ? colors.accent
                      : isCompleted
                        ? colors['accent-soft']
                        : colors.canvas,
                    color: isCurrent ? colors['accent-ink'] : colors.ink,
                    opacity: isClickable ? 1 : 0.45,
                    cursor: isClickable ? 'pointer' : 'not-allowed',
                  }}
                >
                  {isCompleted && !isCurrent ? '✓ ' : `${i + 1}. `}{step.label}
                </button>
              );
            })}
          </div>
        )}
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
              background: colors.border,
              zIndex: 0,
            }}
          />

          {steps.map((step, i) => {
            const isCompleted = completed.has(i);
            const isCurrent = i === current;
            const isClickable = onStepClick && (isCompleted || isCurrent);
            const Tag = isClickable ? 'button' : 'div';

            let circleStyle: React.CSSProperties = {
              width: '36px',
              height: '36px',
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
                background: colors.accent,
                color: colors['accent-ink'],
                boxShadow: `0 0 0 4px ${colors.surface}, 0 0 0 6px ${colors.ink}`,
              };
            } else if (isCompleted) {
              circleStyle = {
                ...circleStyle,
                background: colors.accent,
                color: colors['accent-ink'],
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
                        stroke="currentColor"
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
                left: '18px',
                right: '18px',
                height: '2px',
                background: colors.border,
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
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  border: borders.default,
                  flexShrink: 0,
                  transition: 'transform 0.1s',
                  boxSizing: 'border-box',
                };

                if (isCurrent) {
                  dotStyle = {
                    ...dotStyle,
                    background: colors.accent,
                    boxShadow: `0 0 0 2px ${colors.accent}, 0 0 0 4px ${colors.surface}, 0 0 0 6px ${colors.ink}`,
                    border: `2px solid ${colors.ink}`,
                  };
                } else if (isCompleted) {
                  dotStyle = {
                    ...dotStyle,
                    background: colors.accent,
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
                        width: '36px',
                        height: '36px',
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
                        width: '36px',
                        height: '36px',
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
          .stepper-mobile { display: flex !important; }
          .stepper-desktop { display: none !important; }
        }
      `}</style>
    </>
  );
};

export default GumroadStepper;
