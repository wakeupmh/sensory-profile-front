import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QuickActionsStrip from './QuickActionsStrip';
import ChildHubGrid from './ChildHubGrid';
import type { ChildData } from '../../services/api';

const sampleChildren: ChildData[] = [
  {
    id: 'c1',
    userId: 'u1',
    name: 'Lucas Silva',
    birthDate: '2020-05-10',
    createdAt: '2025-01-01T00:00:00Z',
    updatedAt: '2025-01-01T00:00:00Z',
  },
];

describe('Care Hub dashboard components', () => {
  it('QuickActionsStrip renders all 4 1-click capture links', () => {
    render(
      <MemoryRouter>
        <QuickActionsStrip />
      </MemoryRouter>,
    );

    const hrefs = screen.getAllByRole('link').map((el) => el.getAttribute('href'));
    expect(hrefs).toEqual(['/logs', '/relato-do-dia', '/learnings', '/assessment/new']);
  });

  it('ChildHubGrid renders child identity and direct care shortcuts', () => {
    render(
      <MemoryRouter>
        <ChildHubGrid childrenList={sampleChildren} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Lucas Silva')).toBeInTheDocument();
    const hrefs = screen.getAllByRole('link').map((el) => el.getAttribute('href'));
    expect(hrefs).toContain('/children/c1');
    expect(hrefs).toContain('/consolidated/c1');
    expect(hrefs).toContain('/learnings');
    expect(hrefs).toContain('/goals');
  });
});
