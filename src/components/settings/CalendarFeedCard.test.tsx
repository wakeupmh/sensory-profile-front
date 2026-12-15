import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import CalendarFeedCard, { googleCalendarAddUrl, toWebcalUrl } from './CalendarFeedCard';

const api = vi.hoisted(() => ({
  calendarFeedApi: { get: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));
const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));

vi.mock('../../services/api', () => api);
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

const t = (key: string) => i18n.t(key, { lng: 'pt-BR' });
const URL_HTTPS = 'https://api.example.com/calendar-feed/abc123.ics';

beforeEach(() => {
  vi.clearAllMocks();
  i18n.changeLanguage('pt-BR');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(async () => undefined) },
  });
});

const renderCard = () =>
  render(
    <ToastProvider>
      <CalendarFeedCard />
    </ToastProvider>,
  );

describe('calendar URL helpers', () => {
  it('troca https por webcal e codifica o link do Google', () => {
    expect(toWebcalUrl(URL_HTTPS)).toBe('webcal://api.example.com/calendar-feed/abc123.ics');
    expect(googleCalendarAddUrl(URL_HTTPS)).toBe(
      `https://calendar.google.com/calendar/r?cid=${encodeURIComponent('webcal://api.example.com/calendar-feed/abc123.ics')}`,
    );
  });
});

describe('CalendarFeedCard', () => {
  it('sem link: mostra a descrição e o botão Ativar, que mostra os links', async () => {
    api.calendarFeedApi.get.mockResolvedValue({ url: null });
    api.calendarFeedApi.create.mockResolvedValue({ url: URL_HTTPS });
    renderCard();

    expect(await screen.findByText(t('integrations.calendar.description'))).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: t('integrations.calendar.activate') }));

    expect(await screen.findByRole('button', { name: t('integrations.calendar.copy') })).toBeInTheDocument();
    expect(api.calendarFeedApi.create).toHaveBeenCalledWith('tok');
    expect(screen.getByRole('link', { name: t('integrations.calendar.addGoogle') })).toHaveAttribute(
      'href',
      googleCalendarAddUrl(URL_HTTPS),
    );
    expect(screen.getByRole('link', { name: t('integrations.calendar.addApple') })).toHaveAttribute(
      'href',
      'webcal://api.example.com/calendar-feed/abc123.ics',
    );
    expect(screen.getByText(t('integrations.calendar.privacy'))).toBeInTheDocument();
  });

  it('Copiar link grava o endereço na área de transferência e confirma', async () => {
    api.calendarFeedApi.get.mockResolvedValue({ url: URL_HTTPS });
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: t('integrations.calendar.copy') }));

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(URL_HTTPS);
    expect(await screen.findByText(t('integrations.calendar.copied'))).toBeInTheDocument();
  });

  it('Desativar remove a assinatura e volta ao estado inicial', async () => {
    api.calendarFeedApi.get.mockResolvedValue({ url: URL_HTTPS });
    api.calendarFeedApi.remove.mockResolvedValue(undefined);
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: t('integrations.calendar.disable') }));

    await waitFor(() => expect(api.calendarFeedApi.remove).toHaveBeenCalledWith('tok'));
    expect(await screen.findByRole('button', { name: t('integrations.calendar.activate') })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('integrations.calendar.copy') })).not.toBeInTheDocument();
  });

  it('Gerar novo link pede confirmação antes de rotacionar', async () => {
    api.calendarFeedApi.get.mockResolvedValue({ url: URL_HTTPS });
    api.calendarFeedApi.create.mockResolvedValue({ url: 'https://api.example.com/calendar-feed/new.ics' });
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: t('integrations.calendar.regenerate') }));
    expect(screen.getByText(t('integrations.calendar.regenerateConfirm'))).toBeInTheDocument();
    expect(api.calendarFeedApi.create).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: t('integrations.calendar.regenerateYes') }));
    await waitFor(() => expect(api.calendarFeedApi.create).toHaveBeenCalledWith('tok'));
    expect(screen.getByRole('link', { name: t('integrations.calendar.addApple') })).toHaveAttribute(
      'href',
      'webcal://api.example.com/calendar-feed/new.ics',
    );
  });
});
