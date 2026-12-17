import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n, { loadAppStrings } from '../../../i18n';
import type { SmartFormField, SmartFormSchema } from '../../../types/smartForms';
import QuickReplies from './QuickReplies';
import { detectFieldDomain, detectOptionCue } from './domainCues';

describe('domainCues', () => {
  beforeAll(async () => {
    await loadAppStrings(['pt-BR', 'en-US']);
    await i18n.changeLanguage('pt-BR');
  });

  it('detects sensory, sleep, routine, medication, feeding, and communication domains', () => {
    expect(detectFieldDomain({ id: 'f1', label: 'Barulhos altos incomodam?' })).toBe('sensory');
    expect(detectFieldDomain({ id: 'f2', label: 'Horário de dormir à noite' })).toBe('sleep');
    expect(detectFieldDomain({ id: 'f3', label: 'Rotina da manhã antes da escola' })).toBe('routine');
    expect(detectFieldDomain({ id: 'f4', label: 'Usa algum remédio contínuo?' })).toBe('medication');
    expect(detectFieldDomain({ id: 'f5', label: 'Seletividade alimentar nas refeições' })).toBe('feeding');
    expect(detectFieldDomain({ id: 'f6', label: 'Como é a comunicação e fala?' })).toBe('communication');
    expect(detectFieldDomain({ id: 'f7', label: 'Observações gerais' })).toBeNull();
  });

  it('detects option-level cues for quick visual scanning in QuickReplies', () => {
    expect(detectOptionCue('Pela manhã')).toBe('morning');
    expect(detectOptionCue('À noite')).toBe('evening');
    expect(detectOptionCue('Barulhos altos')).toBe('sensory');
    expect(detectOptionCue('Usa medicação')).toBe('medication');
  });

  it('renders visual cue badges on domain choice chips without altering accessible button names', () => {
    const field: SmartFormField = {
      id: 'f_triggers',
      label: 'O que mais incomoda?',
      type: 'single_choice',
      options: [
        { value: 'noise', label: 'Barulhos altos' },
        { value: 'sleep', label: 'Hora de dormir' },
        { value: 'meds', label: 'Tomar remédio' },
      ],
    };
    const schema: SmartFormSchema = { sections: [{ id: 's1', title: 'Rotina', fields: [field] }] };

    const { container } = render(
      <QuickReplies
        field={field}
        schema={schema}
        value={undefined}
        questionLabel="O que mais incomoda?"
        onAnswer={vi.fn()}
        onSkip={vi.fn()}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Barulhos altos' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Hora de dormir' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tomar remédio' })).toBeInTheDocument();
    expect(container.querySelector('[data-cue="sensory"]')).toBeInTheDocument();
    expect(container.querySelector('[data-cue="sleep"]')).toBeInTheDocument();
    expect(container.querySelector('[data-cue="medication"]')).toBeInTheDocument();
  });
});
