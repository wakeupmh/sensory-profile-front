import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { Theme } from '@radix-ui/themes';
import i18n from '../i18n';
import EvolucaoPage from './EvolucaoPage';

// As três páginas têm suas próprias buscas; aqui só importa qual aparece e com embedded.
vi.mock('./GoalsPage', async () => {
  const React = await import('react');
  return { default: (p: { embedded?: boolean }) => React.createElement('p', null, `GOALS embedded=${String(p.embedded)}`) };
});
vi.mock('./LearningsPage', async () => {
  const React = await import('react');
  return { default: (p: { embedded?: boolean }) => React.createElement('p', null, `LEARNINGS embedded=${String(p.embedded)}`) };
});
vi.mock('./DevelopmentPage', async () => {
  const React = await import('react');
  return { default: (p: { embedded?: boolean }) => React.createElement('p', null, `DEVELOPMENT embedded=${String(p.embedded)}`) };
});

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="search">{location.search}</p>;
}

const renderPage = (path = '/evolucao') =>
  render(
    <Theme>
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <EvolucaoPage />
      </MemoryRouter>
    </Theme>,
  );

describe('EvolucaoPage', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('pt-BR');
  });

  it('shows a single h1 and the Metas tab by default, with only that panel rendered', async () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'Evolução' })).toBeInTheDocument();
    expect(screen.getByText('Metas, o que ela aprendeu e o desenvolvimento, juntos.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Metas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Aprendizados' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText('GOALS embedded=true')).toBeInTheDocument();
    expect(screen.queryByText('LEARNINGS embedded=true')).not.toBeInTheDocument();
    expect(screen.queryByText('DEVELOPMENT embedded=true')).not.toBeInTheDocument();
  });

  it('switches tabs on click and keeps the choice in ?aba=', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: 'Aprendizados' }));
    expect(screen.getByTestId('search')).toHaveTextContent('?aba=aprendizados');
    expect(screen.getByText('LEARNINGS embedded=true')).toBeInTheDocument();
    expect(screen.queryByText('GOALS embedded=true')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Aprendizados' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'evolucao-tab-aprendizados');
  });

  it('moves between tabs with the arrow keys and syncs ?aba=', async () => {
    const user = userEvent.setup();
    renderPage();

    screen.getByRole('tab', { name: 'Metas' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Aprendizados' })).toHaveFocus();
    expect(screen.getByTestId('search')).toHaveTextContent('?aba=aprendizados');

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Desenvolvimento' })).toHaveFocus();
    expect(screen.getByText('DEVELOPMENT embedded=true')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Metas' })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Desenvolvimento' })).toHaveFocus();
    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Metas' })).toHaveFocus();
  });

  it('opens the tab named in ?aba= and falls back to Metas for an unknown value', async () => {
    const { unmount } = renderPage('/evolucao?aba=desenvolvimento');
    expect(screen.getByRole('tab', { name: 'Desenvolvimento' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('DEVELOPMENT embedded=true')).toBeInTheDocument();
    unmount();

    renderPage('/evolucao?aba=nada');
    expect(screen.getByRole('tab', { name: 'Metas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('GOALS embedded=true')).toBeInTheDocument();
  });
});
