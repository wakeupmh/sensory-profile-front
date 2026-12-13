import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../../i18n';
import ArrivalScene from './ArrivalScene';

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('ArrivalScene — chegada ao porto', () => {
  it('agradece, foca o título e oferece imprimir, rever e voltar', () => {
    const onPrint = vi.fn();
    const onReview = vi.fn();
    render(
      <MemoryRouter>
        <ArrivalScene childName="Lucas" onPrint={onPrint} onReview={onReview} />
      </MemoryRouter>,
    );
    const title = screen.getByRole('heading', { name: 'Chegamos.' });
    expect(title).toHaveFocus();
    expect(screen.getByText(/O formulário de Lucas está pronto/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir ou guardar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rever respostas' }));
    expect(onPrint).toHaveBeenCalledOnce();
    expect(onReview).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Voltar ao início' })).toHaveAttribute('href', '/dashboard');
  });
});
