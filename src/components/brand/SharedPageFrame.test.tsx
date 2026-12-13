import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SharedPageFrame, { SharedState } from './SharedPageFrame';

describe('SharedPageFrame', () => {
  it('renders logo, title as h1, subtitle, actions, content and the quiet footer', () => {
    render(
      <SharedPageFrame title="Relatório" subtitle="Somente leitura" actions={<button>Voltar</button>}>
        <p>conteúdo</p>
      </SharedPageFrame>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Relatório' })).toBeInTheDocument();
    expect(screen.getByText('Somente leitura')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
    expect(screen.getByText('conteúdo')).toBeInTheDocument();
    expect(screen.getByText('Vela')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo').textContent).toMatch(/Vela/);
  });

  it('omits the h1 when no title and exposes alert states', () => {
    render(
      <SharedPageFrame>
        <SharedState role="alert">inválido</SharedState>
      </SharedPageFrame>,
    );
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('inválido');
  });
});
