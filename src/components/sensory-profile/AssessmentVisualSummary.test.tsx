import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import '../../i18n';
import AssessmentVisualSummary from './AssessmentVisualSummary';
import { getContrastInk } from './contrast';

describe('AssessmentVisualSummary', () => {
  it('picks contrast-safe ink colors for light vs dark hex backgrounds', () => {
    expect(getContrastInk('#FFE119')).toBe('#0A0A1A');
    expect(getContrastInk('#d62828')).toBe('#FFFFFF');
    expect(getContrastInk('#2f7a3d')).toBe('#FFFFFF');
  });

  it('renders one score bar per section with its classification', () => {
    render(
      <AssessmentVisualSummary
        scoreRows={[
          {
            sectionKey: 'fala',
            section: 'Fala/Linguagem/Comunicação',
            score: 13,
            maxScore: 42,
            classification: 'Leve',
            color: '#fbbf24',
          },
        ]}
      />,
    );

    expect(screen.getByText('Fala/Linguagem/Comunicação')).toBeInTheDocument();
    expect(screen.getByText('13 / 42 (31%)')).toBeInTheDocument();
    expect(screen.getByText('Leve')).toBeInTheDocument();
  });
});
