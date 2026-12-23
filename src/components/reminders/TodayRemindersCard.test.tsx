import { expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TodayRemindersCard, { dueNow } from './TodayRemindersCard';
import { toReminderWhen } from '../../utils/reminderDate';
import { todayLocal } from '../../utils/date';
import type { UpcomingReminder } from '../../types/reminders';

const api = vi.hoisted(() => ({ getUpcoming: vi.fn(), update: vi.fn() }));
vi.mock('../../services/api', () => ({ reminderApi: api }));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => ({ getToken: async () => 'tok' }) }));

const item = (id: string, day: string, time?: string, extra: Partial<UpcomingReminder> = {}) =>
  ({ id, childId: 'c1', title: id, origin: 'manual', status: 'pending', ...toReminderWhen(day, time), ...extra }) as UpcomingReminder;
const kids = [{ id: 'c1', name: 'Lia' }] as never;

it('keeps what is for today or was left from yesterday, and is nobody else\'s', () => {
  const now = new Date(2026, 11, 22, 12);
  const list = [
    item('late', '2026-12-22', '21:30'), item('today', '2026-12-22'), item('yesterday', '2026-12-21'), item('old', '2026-12-20'),
    item('tomorrow', '2026-12-23'), item('derived', '2026-12-22', undefined, { origin: 'medical' }), item('theirs', '2026-12-22', undefined, { assigneeUserId: 'u2' }),
  ];
  expect(dueNow(list, now).map((r) => r.id)).toEqual(['yesterday', 'today', 'late']);
});

it('marks one as done and takes it off the list', async () => {
  api.getUpcoming.mockResolvedValue([item('Levar o laudo', todayLocal(), '21:30')]);
  api.update.mockResolvedValue({});
  const report = vi.fn();
  render(<MemoryRouter><TodayRemindersCard childrenList={kids} onAvailability={report} /></MemoryRouter>);
  expect(await screen.findByText('21:30')).toBeInTheDocument();
  expect(report).toHaveBeenCalledWith(true);
  await userEvent.click(screen.getByRole('button', { name: 'Feito: Levar o laudo' }));
  expect(api.update).toHaveBeenCalledWith('tok', 'Levar o laudo', { status: 'done' });
  await waitFor(() => expect(screen.queryByText('Levar o laudo')).not.toBeInTheDocument());
});

it('a failure only hides it', async () => {
  api.getUpcoming.mockRejectedValue(new Error('503'));
  const report = vi.fn();
  render(<MemoryRouter><TodayRemindersCard childrenList={kids} onAvailability={report} /></MemoryRouter>);
  await waitFor(() => expect(report).toHaveBeenCalledWith(false));
});
