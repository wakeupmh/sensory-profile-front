import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../i18n';
import OfflineIndicator from './OfflineIndicator';

const state = {
  online: true,
  queuedCount: 0,
  failedCount: 0,
};

vi.mock('../hooks/useOfflineLogQueue', () => ({
  useOfflineLogQueue: () => state,
}));

const renderIndicator = () =>
  render(
    <MemoryRouter>
      <OfflineIndicator />
    </MemoryRouter>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  state.online = true;
  state.queuedCount = 0;
  state.failedCount = 0;
});

describe('OfflineIndicator', () => {
  it('fica oculto quando está online e sem pendências', () => {
    const { container } = renderIndicator();
    expect(container.firstChild).toBeNull();
  });

  it('mostra aviso sem link quando só está offline sem fila', () => {
    state.online = false;
    renderIndicator();
    expect(screen.getByText('Sem conexão')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('leva para /logs quando há registros aguardando envio', () => {
    state.queuedCount = 2;
    renderIndicator();
    const link = screen.getByRole('link', { name: /2 registros aguardando/ });
    expect(link).toHaveAttribute('href', '/logs');
  });

  it('leva para /logs quando há registros não enviados', () => {
    state.failedCount = 1;
    renderIndicator();
    const link = screen.getByRole('link', { name: /1 registro não enviado/ });
    expect(link).toHaveAttribute('href', '/logs');
  });
});
