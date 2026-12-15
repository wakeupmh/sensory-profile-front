import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import AbcLogForm from './AbcLogForm';

vi.mock('../design-system/DictateButton', () => ({
  default: () => null,
}));

function fieldByLabel(label: RegExp) {
  return screen.getByLabelText(label) as HTMLTextAreaElement;
}

describe('AbcLogForm', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it('has no required markers and explains that blank fields are fine', () => {
    const { container } = render(<AbcLogForm onSubmit={vi.fn()} />);
    expect(container.querySelectorAll('textarea[required]')).toHaveLength(0);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
    expect(screen.getByText('Pode deixar em branco o que não souber.')).toBeInTheDocument();
  });

  it('does not save when everything is empty and shows a short hint instead', () => {
    const onSubmit = vi.fn();
    render(<AbcLogForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Preencha pelo menos um campo ou a intensidade para salvar.');
  });

  it('fills every empty field with "Não informado" when only one field is written', () => {
    const onSubmit = vi.fn();
    render(<AbcLogForm onSubmit={onSubmit} />);
    fireEvent.change(fieldByLabel(/Qual foi o comportamento/), { target: { value: '  Gritou  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).toHaveBeenCalledWith({
      antecedent: 'Não informado',
      behavior: 'Gritou',
      consequence: 'Não informado',
    });
  });

  it('saves when only the intensity is chosen, keeping the intensity', () => {
    const onSubmit = vi.fn();
    render(<AbcLogForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: /^3 —/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).toHaveBeenCalledWith({
      antecedent: 'Não informado',
      behavior: 'Não informado',
      consequence: 'Não informado',
      intensity: 3,
    });
  });
});
