import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

import SignIn from './SignIn';

const navigateMock = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@supabase/auth-ui-react', () => ({
  Auth: () => <div data-testid="supabase-auth" />,
}));

vi.mock('../context/AuthContext', () => ({
  useAuthContext: () => ({ session: { user: { id: 'u1' } } }),
}));

describe('SignIn redirect', () => {
  beforeEach(() => {
    navigateMock.mockReset();
  });

  it('preserves pathname, search, and hash from location.state.from', () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/sign-in',
            state: {
              from: {
                pathname: '/care-team/accept',
                search: '?token=invite-123',
                hash: '#section',
              },
            },
          },
        ]}
      >
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(navigateMock).toHaveBeenCalledWith('/care-team/accept?token=invite-123#section', { replace: true });
  });

  it('falls back to /dashboard when location.state.from.pathname starts with //', () => {
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/sign-in',
            state: {
              from: {
                pathname: '//evil.example.com/phish',
                search: '?a=1',
                hash: '#x',
              },
            },
          },
        ]}
      >
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(navigateMock).toHaveBeenCalledWith('/dashboard', { replace: true });
  });
});
