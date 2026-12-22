import { describe, expect, it } from 'vitest';
import { compareReminderWhen, formatReminderWhen, fromReminderWhen, reminderIcsTimes, toReminderWhen } from './reminderDate';

describe('reminderDate', () => {
  it.each([['2026-12-25', ''], ['2026-12-25', '21:30'], ['2026-12-25', '00:05']])('%s %s survives the round trip', (day, time) => {
    expect(fromReminderWhen(toReminderWhen(day, time))).toEqual({ day, time });
  });

  it('shows the day that was chosen, with the time when there is one', () => {
    expect(formatReminderWhen(toReminderWhen('2026-12-25'), 'pt-BR')).toBe('25/12/2026');
    expect(formatReminderWhen(toReminderWhen('2026-12-25', '21:30'), 'pt-BR')).toBe('25/12/2026, 21:30');
  });

  it('sorts by the calendar day of whoever reads it, days without a time first', () => {
    const list = [toReminderWhen('2026-12-26'), toReminderWhen('2026-12-25', '21:30'), toReminderWhen('2026-12-25')];
    expect(list.sort(compareReminderWhen).map(fromReminderWhen)).toEqual([
      { day: '2026-12-25', time: '' },
      { day: '2026-12-25', time: '21:30' },
      { day: '2026-12-26', time: '' },
    ]);
  });

  it('older reminders with a stray hour are still that day', () => {
    expect(formatReminderWhen({ dueAt: '2026-12-25T12:00:00.000Z' }, 'pt-BR')).toBe('25/12/2026');
  });

  it('a time becomes a timed calendar event with an alarm', () => {
    expect(reminderIcsTimes(toReminderWhen('2026-12-25'))).not.toHaveProperty('start');
    expect(reminderIcsTimes(toReminderWhen('2026-12-25', '21:30'))).toMatchObject({ start: new Date(2026, 11, 25, 21, 30), alarmMinutesBefore: 0 });
  });
});
