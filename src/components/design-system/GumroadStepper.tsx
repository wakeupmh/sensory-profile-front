import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { colors } from '../../theme/tokens';
import { SAIL_MAIN, SAIL_JIB, HULL } from '../brand/VelaMark';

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

/** Quiet sea line: a horizon, buoys per step and a small boat resting at the current step. */
const GumroadStepper: React.FC<GumroadStepperProps> = ({ steps, current, completed, onStepClick }) => {
  const { t } = useTranslation();
  const n = steps.length;
  const pos = (i: number) => (n <= 1 ? 50 : (i / (n - 1)) * 100);

  return (
    <nav className={n > 7 ? "vstep vstep--dense" : "vstep"} aria-label={t('velaStepper.sectionOf', { current: current + 1, total: n, label: steps[current]?.label ?? '' })}>
      <div className="vstep-sea">
        <span className="vstep-horizon" aria-hidden="true" />
        <span className="vstep-boat" aria-hidden="true" style={{ left: `${pos(current)}%` }}>
          <svg width="22" height="22" viewBox="8 4 48 50" fill="none">
            <path d={SAIL_MAIN} fill={colors.surface} stroke={colors.ink} strokeWidth="2.5" strokeLinejoin="round" />
            <path d={SAIL_JIB} fill={colors.surface} stroke={colors.ink} strokeWidth="2.5" strokeLinejoin="round" />
            <path d={HULL} fill={colors.ink} />
          </svg>
        </span>
        <ol className="vstep-buoys">
          {steps.map((step, i) => {
            const isCompleted = completed.has(i);
            const isCurrent = i === current;
            const state = isCurrent ? 'current' : isCompleted ? 'done' : 'upcoming';
            const isClickable = Boolean(onStepClick) && (isCompleted || isCurrent);
            const inner = (
              <>
                <span className={`vstep-buoy vstep-buoy--${state}`} aria-hidden="true" />
                <span className="vstep-label">{step.label}</span>
              </>
            );
            return (
              <li key={step.key} className={`vstep-step vstep-step--${state}`} style={{ left: `${pos(i)}%` }}>
                {isClickable ? (
                  <button
                    type="button"
                    className="vstep-hit"
                    onClick={() => onStepClick!(i)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-label={t('cDesignSystem.goToStep', { number: i + 1, label: step.label })}
                    title={step.label}
                  >
                    {inner}
                  </button>
                ) : (
                  <div className="vstep-hit" aria-current={isCurrent ? 'step' : undefined} title={step.label}>
                    {inner}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="vstep-caption">
        {t('velaStepper.sectionOf', { current: current + 1, total: n, label: steps[current]?.label ?? '' })}
      </p>
    </nav>
  );
};

export default GumroadStepper;
