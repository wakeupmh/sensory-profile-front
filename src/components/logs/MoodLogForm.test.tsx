import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import MoodLogForm from './MoodLogForm';

describe('MoodLogForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en-US');
  });

  it('keeps Save tappable and explains what is missing instead of silently doing nothing', async () => {
    const onSubmit = vi.fn();
    render(<MoodLogForm onSubmit={onSubmit} />);
    const save = screen.getByRole('button', { name: /save/i });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('radio')[2]);
    // The sail settles before the answer counts.
    await act(() => new Promise((r) => setTimeout(r, 400)));
    fireEvent.click(save);
    expect(onSubmit).toHaveBeenCalledWith({ level: 3 });
  });

  it('starts from an existing entry, so adding details saves without asking again', () => {
    const onSubmit = vi.fn();
    render(<MoodLogForm onSubmit={onSubmit} initial={{ level: 4, tags: ['feliz'] }} />);
    fireEvent.click(screen.getByRole('button', { name: /salvar|save/i }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ level: 4, tags: ['feliz'] }));
  });
});
