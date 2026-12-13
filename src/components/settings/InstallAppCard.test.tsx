import { describe, expect, it, vi, beforeAll, afterEach } from 'vitest';
import i18n from '../../i18n';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InstallAppCard, { isIos } from './InstallAppCard';

describe('InstallAppCard', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('pt-BR');
  });
  afterEach(() => vi.restoreAllMocks());

  it('renders nothing without an install prompt on non-iOS', () => {
    const { container } = render(<InstallAppCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the install button after beforeinstallprompt and triggers the native prompt', async () => {
    render(<InstallAppCard />);
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    const button = await screen.findByRole('button', { name: /Instalar a Vela/ });
    await userEvent.click(button);
    expect(prompt).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Instalar a Vela/ })).not.toBeInTheDocument();
  });

  it('shows iOS instructions on iPhone', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
    render(<InstallAppCard />);
    expect(screen.getByText(/Adicionar à Tela de Início/)).toBeInTheDocument();
  });

  it('detects iOS user agents', () => {
    expect(isIos('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe(true);
    expect(isIos('Mozilla/5.0 (Linux; Android 14)')).toBe(false);
  });
});
