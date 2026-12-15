import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import i18n, { loadAppStrings } from '../../../../i18n';
import type { SmartFormField } from '../../../../types/smartForms';
import type { SmartFormSchema } from '../../../../types/smartForms';
import DateWidget, { todayIso, yesterdayIso } from './DateWidget';
import LongTextWidget from './LongTextWidget';
import NumberWidget, { parseAmount } from './NumberWidget';
import TideWidget, { tideChoices } from './TideWidget';
import TimeWidget, { COMMON_TIMES, isClockTime } from './TimeWidget';
import YesNoWidget, { yesNoOptions } from './YesNoWidget';
import type { WidgetProps } from './types';

vi.mock('../../../design-system/DictateButton', () => ({ default: () => null }));

const base = (field: Partial<SmartFormField>, over: Partial<WidgetProps> = {}): WidgetProps => ({
  field: { id: 'q', label: 'Pergunta', type: 'text', ...field },
  value: undefined,
  onAnswer: vi.fn(),
  onSkip: vi.fn(),
  childName: 'Lucas',
  questionLabel: 'Pergunta',
  ...over,
});

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
  await loadAppStrings(['pt-BR', 'en-US']);
});

describe('TimeWidget', () => {
  it('offers the common evening times and answers with HH:MM', () => {
    const props = base({ type: 'text', widget: 'time' });
    render(<TimeWidget {...props} />);
    expect(COMMON_TIMES).toEqual(['19:30', '20:00', '20:30', '21:00', '21:30', '22:00']);
    fireEvent.click(screen.getByRole('button', { name: '21:30' }));
    expect(props.onAnswer).toHaveBeenCalledWith('21:30');
  });

  it('marks the current time as pressed', () => {
    render(<TimeWidget {...base({ type: 'text' }, { value: '20:00' })} />);
    expect(screen.getByRole('button', { name: '20:00' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '21:00' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('reveals a time input for any other time and answers once confirmed', () => {
    const props = base({ type: 'text' });
    render(<TimeWidget {...props} />);
    expect(screen.queryByLabelText('Escolha o horário')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Outro horário' }));
    const input = screen.getByLabelText('Escolha o horário');
    fireEvent.change(input, { target: { value: '23:15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(props.onAnswer).toHaveBeenCalledWith('23:15');
  });

  it('accepts only clock times', () => {
    expect(isClockTime('19:30')).toBe(true);
    expect(isClockTime('24:00')).toBe(false);
    expect(isClockTime('7:5')).toBe(false);
    expect(isClockTime(undefined)).toBe(false);
  });
});

describe('NumberWidget', () => {
  it('steps the number with − and +, shows the unit, and confirms a string', () => {
    const props = base({ type: 'text', widget: 'number', widgetUnit: 'horas' }, { value: '3' });
    render(<NumberWidget {...props} />);
    expect(screen.getByText('horas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }));
    expect(screen.getByRole('textbox', { name: 'Pergunta' })).toHaveValue('5');
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(props.onAnswer).toHaveBeenCalledWith('4');
  });

  it('does not go below zero', () => {
    render(<NumberWidget {...base({ type: 'text' }, { value: '0' })} />);
    expect(screen.getByRole('button', { name: 'Diminuir' })).toBeDisabled();
  });

  it('accepts a typed amount with a comma and stores it with a dot', () => {
    const props = base({ type: 'text', widget: 'number' });
    render(<NumberWidget {...props} />);
    const confirm = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Pergunta' }), { target: { value: '7,5' } });
    fireEvent.click(confirm);
    expect(props.onAnswer).toHaveBeenCalledWith('7.5');
  });

  it('parses only non-negative amounts', () => {
    expect(parseAmount('8')).toBe(8);
    expect(parseAmount(' 2,25 ')).toBe(2.25);
    expect(parseAmount('-1')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('')).toBeNull();
  });
});

describe('YesNoWidget', () => {
  it('answers a boolean with true or false', () => {
    const props = base({ type: 'boolean', widget: 'yesno' });
    render(<YesNoWidget {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sim' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Não' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith(false);
  });

  it('maps a 2-option single choice to its yes and no values by label', () => {
    const field: SmartFormField = {
      id: 'c',
      label: 'C',
      type: 'single_choice',
      widget: 'yesno',
      options: [
        { value: '2', label: 'Não' },
        { value: '1', label: 'Sim' },
      ],
    };
    expect(yesNoOptions(field)).toEqual([
      { value: '1', label: 'Sim' },
      { value: '2', label: 'Não' },
    ]);
    const props = base(field);
    render(<YesNoWidget {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sim' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith('1');
  });

  it('falls back to option order when the labels are not yes or no', () => {
    const field: SmartFormField = {
      id: 'c',
      label: 'C',
      type: 'single_choice',
      options: [
        { value: 'm', label: 'Masculino' },
        { value: 'f', label: 'Feminino' },
      ],
    };
    expect(yesNoOptions(field)).toEqual([
      { value: 'm', label: 'Masculino' },
      { value: 'f', label: 'Feminino' },
    ]);
    const props = base(field);
    render(<YesNoWidget {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Feminino' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith('f');
  });
});

describe('DateWidget', () => {
  it('computes Hoje and Ontem from the local calendar', () => {
    expect(todayIso(new Date(2026, 2, 12, 23, 30))).toBe('2026-03-12');
    expect(yesterdayIso(new Date(2026, 0, 1, 9))).toBe('2025-12-31');
  });

  it('answers Hoje and Ontem at once, as YYYY-MM-DD', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 2, 12, 10, 0));
    const props = base({ type: 'text', widget: 'date' });
    render(<DateWidget {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith('2026-03-12');
    fireEvent.click(screen.getByRole('button', { name: 'Ontem' }));
    expect(props.onAnswer).toHaveBeenLastCalledWith('2026-03-11');
    vi.useRealTimers();
  });

  it('confirms a date typed into the card', () => {
    const props = base({ type: 'text', widget: 'date' });
    render(<DateWidget {...props} />);
    const confirm = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Pergunta'), { target: { value: '2026-03-04' } });
    fireEvent.click(confirm);
    expect(props.onAnswer).toHaveBeenCalledWith('2026-03-04');
  });
});

describe('LongTextWidget', () => {
  it('sends the trimmed text from a roomy box and needs some text first', () => {
    const props = base({ type: 'textarea', widget: 'longtext' });
    render(<LongTextWidget {...props} />);
    const box = screen.getByRole('textbox', { name: 'Pergunta' });
    expect(box.tagName).toBe('TEXTAREA');
    expect(box).toHaveAttribute('rows', '4');
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeDisabled();
    fireEvent.change(box, { target: { value: '  Gosta de música e de água.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(props.onAnswer).toHaveBeenCalledWith('Gosta de música e de água.');
  });
});

describe('TideWidget', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const schema: SmartFormSchema = {
    sections: [],
    scaleGroups: [
      {
        id: 'sg',
        options: [
          { value: 'f', plainLabel: 'Quase nunca', level: 1 },
          { value: 'm', plainLabel: 'Às vezes', level: 3 },
          { value: 'a', plainLabel: 'Quase todo dia', level: 5 },
          { value: 'n', plainLabel: 'Não se aplica', level: null },
        ],
      },
    ],
  };
  const grouped: SmartFormField = {
    id: 'g',
    label: 'G',
    type: 'single_choice',
    scaleGroupId: 'sg',
    widget: 'tide',
    options: [
      { value: 'f', label: 'Quase nunca' },
      { value: 'm', label: 'Às vezes' },
      { value: 'a', label: 'Quase todo dia' },
      { value: 'n', label: 'Não se aplica' },
    ],
  };

  it('draws the rated options from rare to frequent and keeps off-scale answers as chips', () => {
    const choices = tideChoices(grouped, schema);
    expect(choices?.rated.map((o) => o.value)).toEqual(['f', 'm', 'a']);
    expect(choices?.offScale.map((o) => o.value)).toEqual(['n']);
    expect(tideChoices({ ...grouped, options: grouped.options?.slice(0, 2) }, schema)).toBeNull();
  });

  it('answers a grouped choice with its option value', () => {
    const props = base(grouped, { schema, questionLabel: 'G' });
    render(<TideWidget {...props} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Às vezes' }));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(props.onAnswer).toHaveBeenCalledWith('m');
  });

  it('answers a numeric scale with a number', () => {
    const scale: SmartFormField = { id: 's', label: 'S', type: 'scale', scaleMin: 1, scaleMax: 4, widget: 'tide' };
    const props = base(scale, { questionLabel: 'S' });
    render(<TideWidget {...props} />);
    fireEvent.click(screen.getByRole('radio', { name: '3' }));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(props.onAnswer).toHaveBeenCalledWith(3);
  });

  it('renders nothing for a grouped choice without enough rated options', () => {
    const { container } = render(<TideWidget {...base({ ...grouped, options: grouped.options?.slice(0, 2) }, { schema })} />);
    expect(container).toBeEmptyDOMElement();
  });
});
