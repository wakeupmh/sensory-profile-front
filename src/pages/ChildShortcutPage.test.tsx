import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ChildShortcutPage from './ChildShortcutPage';

const domain = vi.hoisted(() => ({
  childrenLoaded: true,
  effectiveChildId: '' as string,
  children: [] as { id: string }[],
}));

vi.mock('../hooks/useDomainPage', () => ({
  useDomainPage: () => domain,
}));

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/atalho/:target" element={<ChildShortcutPage />} />
        <Route path="/children" element={<div>lista de crianças</div>} />
        <Route path="/children/:childId/turno" element={<div>turno da criança</div>} />
        <Route path="/children/:childId/fechar-o-dia" element={<div>fechar o dia da criança</div>} />
        <Route path="/dashboard" element={<div>painel</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ChildShortcutPage', () => {
  beforeEach(() => {
    domain.childrenLoaded = true;
    domain.effectiveChildId = 'c1';
    domain.children = [{ id: 'c1' }];
  });

  it('forwards /atalho/turno to the remembered child\'s turno page', () => {
    renderAt('/atalho/turno');
    expect(screen.getByText('turno da criança')).toBeInTheDocument();
  });

  it('forwards /atalho/fechar-o-dia to the child\'s fechar-o-dia page', () => {
    renderAt('/atalho/fechar-o-dia');
    expect(screen.getByText('fechar o dia da criança')).toBeInTheDocument();
  });

  it('falls back to /children when there is no child to forward to', () => {
    domain.effectiveChildId = '';
    domain.children = [];
    renderAt('/atalho/turno');
    expect(screen.getByText('lista de crianças')).toBeInTheDocument();
  });

  it('waits for the child list before deciding where to go', () => {
    domain.childrenLoaded = false;
    domain.effectiveChildId = '';
    renderAt('/atalho/turno');
    expect(screen.queryByText('lista de crianças')).not.toBeInTheDocument();
    expect(screen.queryByText('turno da criança')).not.toBeInTheDocument();
  });

  it('sends an unknown shortcut target to /dashboard', () => {
    renderAt('/atalho/inexistente');
    expect(screen.getByText('painel')).toBeInTheDocument();
  });
});
