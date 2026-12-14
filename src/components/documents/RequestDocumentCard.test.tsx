import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18n from '../../i18n';
import RequestDocumentCard from './RequestDocumentCard';
import type { DocumentRecord } from '../../types/documents';

const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));
const api = vi.hoisted(() => ({ documentApi: { getDownloadUrl: vi.fn() } }));

vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../../services/api', () => api);

const doc = (id: string, title: string): DocumentRecord => ({
  id, childId: 'c1', title, mimeType: 'application/pdf', sizeBytes: 10, createdAt: '', updatedAt: '',
});

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async () => undefined) } });
});

describe('RequestDocumentCard', () => {
  it('monta a frase pronta com o documento escolhido e o primeiro nome da criança', () => {
    render(<RequestDocumentCard documents={[doc('d1', 'laudo.pdf'), doc('d2', 'receita.pdf')]} childName="Ana Clara" />);
    expect(screen.getByRole('textbox', { name: 'Frase pronta' })).toHaveValue('Segue o laudo de Ana.');

    fireEvent.change(screen.getByLabelText('Documento'), { target: { value: 'd2' } });
    expect(screen.getByRole('textbox', { name: 'Frase pronta' })).toHaveValue('Segue o receita de Ana.');
  });

  it('copia a frase pronta', async () => {
    render(<RequestDocumentCard documents={[doc('d1', 'laudo.pdf')]} childName="Ana" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar a frase' }));
    await waitFor(() => expect(screen.getByText('Frase copiada.')).toBeInTheDocument());
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Segue o laudo de Ana.');
  });

  it('sem arquivo compartilhável, baixa o arquivo', async () => {
    api.documentApi.getDownloadUrl.mockResolvedValue({ downloadUrl: 'https://s3.example/x' });
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, blob: async () => new Blob(['pdf'], { type: 'application/pdf' }) })) as unknown as typeof fetch;
    const createObjectURL = vi.fn(() => 'blob:x');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });

    render(<RequestDocumentCard documents={[doc('d1', 'laudo.pdf')]} childName="Ana" />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar o arquivo' }));

    await waitFor(() => expect(createObjectURL).toHaveBeenCalled());
    expect(api.documentApi.getDownloadUrl).toHaveBeenCalledWith('tok', 'd1');
    expect(screen.getByText(/Baixei o arquivo/)).toBeInTheDocument();
  });

  it('com suporte a arquivos, usa a folha de compartilhar com o próprio arquivo', async () => {
    api.documentApi.getDownloadUrl.mockResolvedValue({ downloadUrl: 'https://s3.example/x' });
    globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, blob: async () => new Blob(['pdf'], { type: 'application/pdf' }) })) as unknown as typeof fetch;
    const share = vi.fn<(data: { files: File[]; text: string }) => Promise<void>>(async () => undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: vi.fn(() => true) });

    render(<RequestDocumentCard documents={[doc('d1', 'laudo.pdf')]} childName="Ana" />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar o arquivo' }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    const payload = share.mock.calls[0][0];
    expect(payload.files[0].name).toBe('laudo.pdf');
    expect(payload.text).toBe('Segue o laudo de Ana.');
  });
});
