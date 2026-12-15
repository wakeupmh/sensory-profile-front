import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import { DailyReportCard, type DailyReportCardProps } from './DailyReportCard';
import type { DailyReport } from '../../types/dailyReports';

vi.mock('../design-system/DictateButton', () => ({ default: () => null }));

const report: DailyReport = {
  id: 'r1',
  childId: 'c1',
  reportDate: '2026-12-10',
  status: 'ready',
  transcript: 'Dormiu cedo e acordou bem.',
  structured: {
    summary: 'Dia tranquilo.',
    suggestedLogs: [
      { logType: 'sleep', notes: 'Dormiu às 20h' },
      { logType: 'food', notes: 'Almoço' },
    ],
  },
  error: null,
  hasAudio: false,
  audioExpiresAt: null,
  createdAt: '2026-12-10T10:00:00Z',
  updatedAt: '2026-12-10T10:00:00Z',
};

function renderCard(props: Partial<DailyReportCardProps> = {}) {
  const onConfirmLog = vi.fn();
  render(
    <DailyReportCard
      report={report}
      expanded
      onToggleExpand={vi.fn()}
      pollTimedOut={false}
      retrying={false}
      onRetry={vi.fn()}
      loadingAudio={false}
      onPlayAudio={vi.fn()}
      onAudioError={vi.fn()}
      onRequestDelete={vi.fn()}
      savedLogs={new Set()}
      savingLogKey={null}
      adjustedData={{}}
      editingSuggestionKey={null}
      onToggleEditSuggestion={vi.fn()}
      onAdjustSuggestion={vi.fn()}
      onConfirmLog={onConfirmLog}
      onSaveTranscript={vi.fn().mockResolvedValue(true)}
      savingTranscript={false}
      {...props}
    />,
  );
  return { onConfirmLog };
}

describe('DailyReportCard suggested logs', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it('saves normally and shows no note when nothing was logged that day', () => {
    const { onConfirmLog } = renderCard();
    expect(screen.queryByText('Já registrado hoje')).not.toBeInTheDocument();
    const saveButtons = screen.getAllByRole('button', { name: 'Salvar registro' });
    expect(saveButtons).toHaveLength(2);
    fireEvent.click(saveButtons[0]);
    expect(onConfirmLog).toHaveBeenCalledWith(report.structured!.suggestedLogs![0], 0);
  });

  it('marks a sleep suggestion as already logged and offers "Salvar mesmo assim"', () => {
    const { onConfirmLog } = renderCard({ existingLogTypes: ['sleep'] });
    expect(screen.getByText('Já registrado hoje')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Salvar mesmo assim' });
    fireEvent.click(button);
    expect(onConfirmLog).toHaveBeenCalledWith(report.structured!.suggestedLogs![0], 0);
    // Só a sugestão de sono é duplicada; a de alimentação continua normal.
    expect(screen.getByRole('button', { name: 'Salvar registro' })).toBeInTheDocument();
  });

  it('does not flag food suggestions even if food was logged earlier', () => {
    renderCard({ existingLogTypes: ['food'] });
    expect(screen.queryByText('Já registrado hoje')).not.toBeInTheDocument();
  });
});
