import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import CloseDayCard from './CloseDayCard';
import { localDateKey, markDayClosed } from '../../services/closeDay';
import type { ChildData } from '../../services/api';

const child = (id: string, name: string) => ({ id, name } as ChildData);

const at = (hour: number, minute = 0, day = 14) => new Date(2026, 11, day, hour, minute, 0, 0);

const renderCard = (children: ChildData[]) =>
  render(
    <Theme>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Routes>
          <Route path="/dashboard" element={<CloseDayCard childrenList={children} />} />
          <Route path="/children/:childId/fechar-o-dia" element={<p>FECHAR</p>} />
        </Routes>
      </MemoryRouter>
    </Theme>,
  );

describe('CloseDayCard (Home)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a card in the night, with the child first name and one button', async () => {
    vi.setSystemTime(at(22, 0));
    renderCard([child('c1', 'Ana Clara Souza')]);
    expect(screen.getByText('Fechar o dia de Ana? Três toques.')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('is hidden during the day', () => {
    vi.setSystemTime(at(14, 0));
    renderCard([child('c1', 'Ana')]);
    expect(screen.queryByText(/Três toques/)).toBeNull();
  });

  it('is hidden once the child day is closed today', () => {
    vi.setSystemTime(at(22, 0));
    markDayClosed('c1', at(20, 0));
    renderCard([child('c1', 'Ana'), child('c2', 'Bruno')]);
    expect(screen.queryByText('Fechar o dia de Ana? Três toques.')).toBeNull();
    expect(screen.getByText('Fechar o dia de Bruno? Três toques.')).toBeInTheDocument();
  });

  it('comes back the next day, since the mark is per local date', () => {
    vi.setSystemTime(at(22, 0, 13));
    markDayClosed('c1', at(22, 0, 13));
    expect(localDateKey(at(22, 0, 14))).not.toBe(localDateKey(at(22, 0, 13)));
    vi.setSystemTime(at(22, 0, 14));
    renderCard([child('c1', 'Ana')]);
    expect(screen.getByText('Fechar o dia de Ana? Três toques.')).toBeInTheDocument();
  });

  it('shows at most three cards', () => {
    vi.setSystemTime(at(23, 0));
    renderCard([child('a', 'Ana'), child('b', 'Bia'), child('c', 'Caio'), child('d', 'Duda')]);
    expect(screen.getByTestId('closeday-cards').children).toHaveLength(3);
    expect(screen.queryByText(/Duda/)).toBeNull();
  });

  it('the button opens the close-day page for that child', async () => {
    vi.setSystemTime(at(22, 0));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCard([child('c1', 'Ana')]);
    await user.click(screen.getByRole('button', { name: 'Fechar o dia' }));
    expect(screen.getByText('FECHAR')).toBeInTheDocument();
  });
});
