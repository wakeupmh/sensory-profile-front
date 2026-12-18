import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PapeisPage from './PapeisPage';

describe('PapeisPage', () => {
  it('mostra título, subtítulo e os cards na ordem certa', () => {
    render(
      <MemoryRouter>
        <PapeisPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Papéis' })).toBeInTheDocument();
    expect(screen.getByText('Documentos, prazos e textos prontos, num lugar só.')).toBeInTheDocument();

    const links = screen.getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/documents',
      '/papeis/pacote',
      '/papeis/papelada',
      '/documents',
      '/forms',
      '/mensagens',
      '/direitos',
    ]);
    expect(links[1]).toHaveTextContent('Montar pacote');
    expect(links[1]).toHaveTextContent('Junte o que a escola, o médico ou o plano pediu.');
    expect(links[2]).toHaveTextContent('Papelada');
  });
});
