import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentRecord } from '../../types/documents';

const api = vi.hoisted(() => ({ documentApi: { getDownloadUrl: vi.fn() } }));
vi.mock('../../services/api', () => api);

import { deliverFiles, prepareFiles } from './packageShare';

const doc = (id: string, title: string): DocumentRecord => ({
  id, childId: 'c1', title, mimeType: 'application/pdf', sizeBytes: 1, createdAt: '', updatedAt: '',
});

const file = (name: string) => new File(['x'], name, { type: 'application/pdf' });

function domError(name: string): DOMException {
  return new DOMException('msg', name);
}

const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
const originalCanShare = Object.getOwnPropertyDescriptor(navigator, 'canShare');

function setShare(share: unknown, canShare: unknown) {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: canShare });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:x') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  globalThis.fetch = vi.fn(async () => ({
    ok: true, status: 200, blob: async () => new Blob(['pdf'], { type: 'application/pdf' }),
  })) as unknown as typeof fetch;
  api.documentApi.getDownloadUrl.mockImplementation(async (_token: string | null, id: string) => ({ downloadUrl: `https://s3.example/${id}` }));
});

afterEach(() => {
  if (originalShare) Object.defineProperty(navigator, 'share', originalShare);
  else delete (navigator as { share?: unknown }).share;
  if (originalCanShare) Object.defineProperty(navigator, 'canShare', originalCanShare);
  else delete (navigator as { canShare?: unknown }).canShare;
});

describe('prepareFiles', () => {
  it('baixa cada documento, avisando o progresso, com nome e extensão', async () => {
    const progress: [number, number][] = [];
    const files = await prepareFiles('tok', [doc('a', 'laudo'), doc('b', 'receita.pdf')], (done, total) => progress.push([done, total]));
    expect(api.documentApi.getDownloadUrl).toHaveBeenCalledWith('tok', 'a');
    expect(files.map((f) => f.name)).toEqual(['laudo.pdf', 'receita.pdf']);
    expect(progress).toEqual([[1, 2], [2, 2]]);
  });

  it('se um download falha, a preparação para com o erro', async () => {
    globalThis.fetch = vi.fn(async () => ({ ok: false, status: 500 })) as unknown as typeof fetch;
    await expect(prepareFiles('tok', [doc('a', 'laudo')])).rejects.toThrow('download 500');
  });
});

describe('deliverFiles', () => {
  it('com suporte, usa a folha de compartilhar com os arquivos e o texto', async () => {
    const share = vi.fn(async () => undefined);
    setShare(share, () => true);
    const files = [file('laudo.pdf')];
    await expect(deliverFiles(files, 'Olá', 'Pacote')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ files, text: 'Olá', title: 'Pacote' });
  });

  it('cancelar a folha (AbortError) é quieto', async () => {
    setShare(vi.fn(async () => { throw domError('AbortError'); }), () => true);
    await expect(deliverFiles([file('a.pdf')], 'Olá', 'Pacote')).resolves.toBe('cancelled');
  });

  it('recusado pelo navegador (NotAllowedError) baixa os arquivos', async () => {
    setShare(vi.fn(async () => { throw domError('NotAllowedError'); }), () => true);
    await expect(deliverFiles([file('a.pdf'), file('b.pdf')], 'Olá', 'Pacote')).resolves.toBe('downloaded');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
  });

  it('sem suporte a arquivos, baixa direto', async () => {
    setShare(undefined, undefined);
    await expect(deliverFiles([file('a.pdf')], 'Olá', 'Pacote')).resolves.toBe('downloaded');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('outro erro sobe para a tela', async () => {
    setShare(vi.fn(async () => { throw new Error('boom'); }), () => true);
    await expect(deliverFiles([file('a.pdf')], 'Olá', 'Pacote')).rejects.toThrow('boom');
  });
});
