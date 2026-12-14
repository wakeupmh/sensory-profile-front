import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '../i18n';

const { auth, pageState } = vi.hoisted(() => ({
  auth: {
    getToken: async () => 'token-123',
    isLoaded: true,
    session: { user: { id: 'user-1' } },
    signOut: async () => undefined,
  },
  pageState: {
    children: [{ id: 'child-1', name: 'Lia Souza', birthDate: '2019-03-10' }],
    childrenLoaded: true,
    childrenError: null as string | null,
    selectedChildId: 'child-1',
    setSelectedChildId: () => undefined,
    effectiveChildId: 'child-1',
  },
}));

const docsList = vi.fn();
const getDownloadUrl = vi.fn();

vi.mock('../context/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/useDomainPage', () => ({ useDomainPage: () => pageState }));
vi.mock('../services/api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../services/api')>();
  return {
    ...real,
    documentApi: {
      ...real.documentApi,
      list: (...a: unknown[]) => docsList(...a),
      getDownloadUrl: (...a: unknown[]) => getDownloadUrl(...a),
    },
  };
});

import PacotePage from './PacotePage';

const doc = (id: string, title: string) => ({
  id, childId: 'child-1', title, mimeType: 'application/pdf', sizeBytes: 10, createdAt: '', updatedAt: '',
});

const DOCS = [
  doc('laudo', 'Laudo neuropediatra.pdf'),
  doc('receita', 'Receita de risperidona.pdf'),
  doc('relatorio', 'Relatório da terapia.pdf'),
];

function renderPage(path = '/papeis/pacote') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/papeis/pacote" element={<PacotePage />} />
        <Route path="/documents" element={<p>tela de documentos</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function setShare(share: unknown, canShare: unknown) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: canShare });
}

beforeEach(async () => {
  await i18n.changeLanguage('pt-BR');
  docsList.mockReset().mockResolvedValue(DOCS);
  getDownloadUrl.mockReset().mockImplementation(async (_t: string, id: string) => ({ downloadUrl: `https://s3.example/${id}` }));
  globalThis.fetch = vi.fn(async () => ({
    ok: true, status: 200, blob: async () => new Blob(['pdf'], { type: 'application/pdf' }),
  })) as unknown as typeof fetch;
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:x') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  setShare(undefined, undefined);
});

describe('PacotePage', () => {
  it('pré-marca os documentos que combinam com o destino e deixa desmarcar', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Escola' }));
    expect(screen.getByRole('button', { name: 'Escola' })).toHaveAttribute('aria-pressed', 'true');

    const laudo = await screen.findByRole('checkbox', { name: 'Laudo neuropediatra' });
    expect(laudo).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Relatório da terapia' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Receita de risperidona' })).not.toBeChecked();

    await user.click(laudo);
    expect(laudo).not.toBeChecked();
  });

  it('usa a URL para o destino e a frase traz o primeiro nome e os documentos marcados', async () => {
    const user = userEvent.setup();
    renderPage('/papeis/pacote?destino=medico');
    expect(await screen.findByRole('button', { name: 'Médico' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('checkbox', { name: 'Receita de risperidona' })).toBeChecked();

    const card = screen.getByRole('textbox');
    await waitFor(() => expect((card as HTMLTextAreaElement).value).toContain('Lia'));
    expect((card as HTMLTextAreaElement).value).toContain('Olá. Seguem os documentos de Lia para o médico: ');
    await user.click(screen.getByRole('button', { name: 'Terapeuta' }));
    expect(screen.getByRole('button', { name: 'Terapeuta' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('com suporte a arquivos, envia pela folha de compartilhar com os arquivos e a frase', async () => {
    const user = userEvent.setup();
    const share = vi.fn<(data: { files: File[]; text: string }) => Promise<void>>(async () => undefined);
    setShare(share, () => true);
    renderPage('/papeis/pacote?destino=escola');
    await screen.findByRole('checkbox', { name: 'Laudo neuropediatra' });

    await user.click(screen.getByRole('button', { name: 'Enviar os arquivos' }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    const payload = share.mock.calls[0][0];
    expect(payload.files.map((f) => f.name)).toEqual(['Laudo neuropediatra.pdf', 'Relatório da terapia.pdf']);
    expect(payload.text).toContain('Lia');
    expect(getDownloadUrl).toHaveBeenCalledWith('token-123', 'laudo');
  });

  it('sem suporte a arquivos, baixa cada um e avisa para anexar na conversa', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:x');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    renderPage('/papeis/pacote?destino=escola');
    await screen.findByRole('checkbox', { name: 'Laudo neuropediatra' });

    await user.click(screen.getByRole('button', { name: 'Enviar os arquivos' }));
    expect(await screen.findByText('Baixei os arquivos. Agora é só anexar na conversa.')).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledTimes(2);
  });

  it('cancelar a folha de compartilhar não mostra erro', async () => {
    const user = userEvent.setup();
    setShare(vi.fn(async () => { throw new DOMException('cancel', 'AbortError'); }), () => true);
    renderPage('/papeis/pacote?destino=escola');
    await screen.findByRole('checkbox', { name: 'Laudo neuropediatra' });

    await user.click(screen.getByRole('button', { name: 'Enviar os arquivos' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar os arquivos' })).not.toBeDisabled());
    expect(screen.queryByText(/Não consegui preparar/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Baixei os arquivos/)).not.toBeInTheDocument();
  });

  it('erro de download mostra mensagem clara', async () => {
    const user = userEvent.setup();
    getDownloadUrl.mockRejectedValueOnce(new Error('network'));
    renderPage('/papeis/pacote?destino=escola');
    await screen.findByRole('checkbox', { name: 'Laudo neuropediatra' });

    await user.click(screen.getByRole('button', { name: 'Enviar os arquivos' }));
    expect(await screen.findByText('Não consegui preparar os arquivos. Confira a conexão e tente de novo.')).toBeInTheDocument();
  });

  it('criança sem documentos mostra estado vazio com link para Documentos', async () => {
    const user = userEvent.setup();
    docsList.mockResolvedValueOnce([]);
    renderPage('/papeis/pacote?destino=plano');
    const link = await screen.findByRole('link', { name: 'Abrir Documentos' });
    expect(link).toHaveAttribute('href', '/documents?childId=child-1');
    expect(screen.queryByRole('button', { name: 'Enviar os arquivos' })).not.toBeInTheDocument();
    await user.click(link);
    expect(await screen.findByText('tela de documentos')).toBeInTheDocument();
  });

  it('mostra os cinco destinos', async () => {
    renderPage();
    const group = screen.getByRole('group');
    for (const name of ['Escola', 'Médico', 'Terapeuta', 'Plano de saúde', 'INSS/BPC']) {
      expect(within(group).getByRole('button', { name })).toBeInTheDocument();
    }
  });
});
