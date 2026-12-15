import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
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
  it('ChildHubGrid renders the child identity and only the profile link', () => {
    render(
      <MemoryRouter>
        <ChildHubGrid childrenList={sampleChildren} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Lucas Silva')).toBeInTheDocument();
    const hrefs = screen.getAllByRole('link').map((el) => el.getAttribute('href'));
    expect(hrefs).toEqual(['/children', '/children/c1']);
    expect(hrefs).not.toContain('/learnings');
    expect(hrefs).not.toContain('/goals');
    expect(hrefs).not.toContain('/consolidated/c1');
  });
});
