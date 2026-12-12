import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n';
import SimpleBarChart from './behavior-insights/SimpleBarChart';
import MoodTrendChart from './recap/MoodTrendChart';
import GoalProgressChart from './goals/GoalProgressChart';
import AssessmentsSection from './consolidated-report/AssessmentsSection';
import LogsSummary from './consolidated-report/LogsSummary';

describe('Charts & Reports Upgrades', () => {
  it('SimpleBarChart supports interactive bar selection', () => {
    const onSelect = vi.fn();
    render(
      <SimpleBarChart
        label="Weekday"
        accentColor="var(--color-brand-cyan)"
        data={[
          { key: '0', label: 'Sun', value: 0, tooltip: 'Sun: 0' },
          { key: '1', label: 'Mon', value: 4, tooltip: 'Mon: 4' },
        ]}
        selectedKey="1"
        onSelect={onSelect}
      />,
    );

    const monBtn = screen.getByRole('button', { name: 'Mon: 4' });
    expect(monBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(monBtn);
    expect(onSelect).toHaveBeenCalledWith('1');
  });

  it('MoodTrendChart renders average line and interactive day pill on click', () => {
    render(
      <MoodTrendChart
        daysInMonth={30}
        data={[
          { day: 2, average: 4.5 },
          { day: 15, average: 2.5 },
        ]}
      />,
    );

    expect(screen.getByText('Ø 3.5')).toBeInTheDocument();
    const bars = screen.getAllByRole('button');
    expect(bars).toHaveLength(2);
    fireEvent.click(bars[0]);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('GoalProgressChart plots time-proportional points and shows entry details on click', () => {
    render(
      <GoalProgressChart
        baseline={2}
        target={10}
        unit="words"
        entries={[
          { id: 'e1', goalId: 'g1', value: 3, recordedAt: '2026-03-01T10:00:00Z', notes: 'Started session', therapySessionId: null, createdAt: '' },
          { id: 'e2', goalId: 'g1', value: 7, recordedAt: '2026-03-20T10:00:00Z', notes: 'Great progress', therapySessionId: null, createdAt: '' },
        ]}
      />,
    );

    const points = screen.getAllByRole('button');
    expect(points).toHaveLength(2);
    fireEvent.click(points[1]);
    expect(screen.getByRole('status')).toHaveTextContent('7 words');
    expect(screen.getByRole('status')).toHaveTextContent('Great progress');
  });

  it('AssessmentsSection renders scoresJson mini-bars and report link when not public', () => {
    render(
      <MemoryRouter>
        <AssessmentsSection
          data={{
            count: 1,
            recent: [
              {
                id: 'assess-1',
                instrumentId: 'crianca-3-14',
                completedAt: '2026-04-01T12:00:00Z',
                scoresJson: { auditivo: 24 },
              },
            ],
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Processamento Auditivo')).toBeInTheDocument();
    expect(screen.getByText('24/40')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/assessment/assess-1/report');
  });

  it('LogsSummary renders proportional stacked bar and percentages', () => {
    render(
      <LogsSummary
        data={{
          totalCount: 4,
          byType: { abc: 1, mood: 3 },
        }}
      />,
    );

    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.getByText(/25%/)).toBeInTheDocument();
    expect(screen.getByText(/75%/)).toBeInTheDocument();
  });
});
