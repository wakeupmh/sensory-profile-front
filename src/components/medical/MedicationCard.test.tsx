import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import MedicationCard, { doseWhen } from './MedicationCard';
import type { Medication, MedicationDose } from '../../types/medical';

const t = i18n.getFixedT('pt-BR') as unknown as (k: string, o?: Record<string, string>) => string;

const medication: Medication = {
  id: 'm1',
  userId: 'u1',
  childId: 'c1',
  name: 'Ritalina',
  dosage: '10mg',
  frequency: '2x ao dia',
  startDate: null,
  endDate: null,
  prescribingDoctor: null,
  active: true,
  notes: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('doseWhen', () => {
  const now = new Date(2026, 11, 14, 18, 0);

  it('shows only the time for a dose given today', () => {
    const iso = new Date(2026, 11, 14, 14, 5).toISOString();
    expect(doseWhen(iso, 'pt-BR', t, now)).toBe('14:05');
  });

  it('prefixes the time with "ontem" for a dose from the previous day', () => {
    const iso = new Date(2026, 11, 13, 22, 10).toISOString();
    expect(doseWhen(iso, 'pt-BR', t, now)).toBe('ontem, 22:10');
  });
});

describe('MedicationCard give button', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  const baseProps = { medication, onEdit: vi.fn(), onDelete: vi.fn() };

  it('calls onGive with the medication when "Dei agora" is pressed', () => {
    const onGive = vi.fn();
    render(<MedicationCard {...baseProps} onGive={onGive} />);
    fireEvent.click(screen.getByText('Dei agora'));
    expect(onGive).toHaveBeenCalledTimes(1);
    expect(onGive).toHaveBeenCalledWith(medication);
  });

  it('renders no give button when onGive is not provided', () => {
    render(<MedicationCard {...baseProps} />);
    expect(screen.queryByText('Dei agora')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Anotar dose/ })).not.toBeInTheDocument();
  });

  it('shows the last dose line when one was given recently', () => {
    const dose: MedicationDose = {
      id: 'd1',
      medicationId: 'm1',
      medicationName: 'Ritalina',
      dosage: '10mg',
      givenAt: new Date().toISOString(),
      canDelete: true,
    };
    render(<MedicationCard {...baseProps} lastDose={dose} onGive={vi.fn()} />);
    expect(screen.getByText(/Última dose:/)).toBeInTheDocument();
  });
});
