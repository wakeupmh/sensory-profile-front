import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import '../../i18n';
import AssessmentVisualSummary from './AssessmentVisualSummary';
import { getContrastInk } from './contrast';
import { crianca3a14 } from '../../instruments/crianca-3-14';
import type { SensorySection } from './types';

describe('AssessmentVisualSummary', () => {
  it('picks contrast-safe ink colors for light vs dark hex backgrounds', () => {
    expect(getContrastInk('#FFE119')).toBe('#0A0A1A');
    expect(getContrastInk('#d62828')).toBe('#FFFFFF');
    expect(getContrastInk('#2f7a3d')).toBe('#FFFFFF');
  });

  it('renders banded score bars and computes Dunn 4-quadrant percentages from items', () => {
    const sections: Record<string, SensorySection> = {
      auditoryProcessing: {
        items: [
          { id: 1, quadrant: 'EV', description: 'Item 1', response: 'quase sempre' }, // 5
          { id: 2, quadrant: 'EX', description: 'Item 2', response: 'quase nunca' },  // 1
          { id: 3, quadrant: 'SN', description: 'Item 3', response: 'metade do tempo' }, // 3
          { id: 4, quadrant: 'OB', description: 'Item 4', response: 'frequentemente' }, // 4
        ],
      },
    };

    render(
      <AssessmentVisualSummary
        instrument={crianca3a14}
        scoreRows={[
          {
            sectionKey: 'auditoryProcessing',
            section: 'Processamento Auditivo',
            score: 13,
            maxScore: 20,
            classification: 'Atípico leve',
            color: '#e08e0b',
          },
        ]}
        sections={sections}
        responseValueMap={{
          'quase sempre': 5,
          frequentemente: 4,
          'metade do tempo': 3,
          ocasionalmente: 2,
          'quase nunca': 1,
          'não se aplica': 0,
        }}
      />,
    );

    expect(screen.getByText('Processamento Auditivo')).toBeInTheDocument();
    expect(screen.getByText('13 / 20 (65%)')).toBeInTheDocument();
    expect(screen.getByText('Atípico leve')).toBeInTheDocument();
    // EX = 1/5 = 20%, EV = 5/5 = 100%, SN = 3/5 = 60%, OB = 4/5 = 80%
    expect(screen.getByText('EX (20%)')).toBeInTheDocument();
    expect(screen.getByText('EV (100%)')).toBeInTheDocument();
    expect(screen.getByText('SN (60%)')).toBeInTheDocument();
    expect(screen.getByText('OB (80%)')).toBeInTheDocument();
  });
});
