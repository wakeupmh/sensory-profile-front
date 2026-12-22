import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotifyHere from './NotifyHere';

const push = vi.hoisted(() => ({ getCurrentPushSubscription: vi.fn(), getPushPermissionState: vi.fn(), subscribeToPush: vi.fn() }));
const key = vi.hoisted(() => vi.fn());
vi.mock('../../services/pushNotifications', () => push);
vi.mock('../../services/api', () => ({ notificationApi: { getPushPublicKey: key } }));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => ({ getToken: async () => 'tok' }) }));

beforeEach(() => {
  vi.clearAllMocks();
  key.mockResolvedValue('k');
  push.getPushPermissionState.mockReturnValue('default');
  push.getCurrentPushSubscription.mockResolvedValue(null);
});

it('offers to turn alerts on, right there', async () => {
  push.subscribeToPush.mockResolvedValue(undefined);
  render(<NotifyHere />);
  await userEvent.click(await screen.findByRole('button', { name: 'Ligar os avisos' }));
  expect(await screen.findByText('Este aparelho avisa na hora.')).toBeInTheDocument();
});

it.each([
  ['denied', 'k', /bloqueados/],
  ['unsupported', 'k', /não dá para avisar/],
  ['default', null, /não dá para avisar/],
])('with permission %s and key %s it promises nothing on the device', async (permission, publicKey, text) => {
  push.getPushPermissionState.mockReturnValue(permission);
  key.mockResolvedValue(publicKey);
  render(<NotifyHere />);
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

it('says so when this device is already on', async () => {
  push.getPushPermissionState.mockReturnValue('granted');
  push.getCurrentPushSubscription.mockResolvedValue({});
  render(<NotifyHere />);
  expect(await screen.findByText('Este aparelho avisa na hora.')).toBeInTheDocument();
});
