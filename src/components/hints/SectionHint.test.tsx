import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n, { loadAppStrings } from '../../i18n';
import SectionHint from './SectionHint';

beforeAll(async () => {
  await loadAppStrings(['pt-BR']);
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  localStorage.clear();
  // The home tour is finished: hints are allowed to show.
  localStorage.setItem('vela.tour.v1', 'done');
});

describe('SectionHint', () => {
  it('shows its text once, with a quiet dismiss button', () => {
    render(<SectionHint id="logs">Um toque no + anota o momento.</SectionHint>);
    expect(screen.getByRole('note')).toHaveTextContent('Um toque no + anota o momento.');
    expect(screen.getByRole('button', { name: 'Entendi' })).toBeInTheDocument();
  });

  it('stays dismissed after a reload, using the vela.hint.<id> key', () => {
    const first = render(<SectionHint id="goals">Metas pequenas.</SectionHint>);
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));

    expect(screen.queryByRole('note')).toBeNull();
    expect(localStorage.getItem('vela.hint.goals')).toBe('done');

    first.unmount();
    render(<SectionHint id="goals">Metas pequenas.</SectionHint>);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('stays hidden while the home tour has not been finished', () => {
    localStorage.removeItem('vela.tour.v1');
    render(<SectionHint id="handoff">Quem chegar vai ver este resumo.</SectionHint>);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('never shows two hints at once: the first one on screen keeps the slot', () => {
    const { unmount } = render(
      <>
        <SectionHint id="logs">Primeiro.</SectionHint>
        <SectionHint id="goals">Segundo.</SectionHint>
      </>,
    );
    expect(screen.getAllByRole('note')).toHaveLength(1);
    expect(screen.getByRole('note')).toHaveTextContent('Primeiro.');

    // Dismissing the first one does not make the second show on the same screen.
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(screen.queryByRole('note')).toBeNull();
    unmount();
  });

  it('frees the slot when its screen goes away, so the next page can show its hint', () => {
    const first = render(<SectionHint id="share">Só quem você convidar vê.</SectionHint>);
    first.unmount();
    render(<SectionHint id="learnings">Guarde o que funcionou.</SectionHint>);
    expect(screen.getByRole('note')).toHaveTextContent('Guarde o que funcionou.');
  });
});
