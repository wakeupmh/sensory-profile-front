import { documentApi } from '../../services/api';
import type { DocumentRecord } from '../../types/documents';
import { downloadFile, shareFileName } from '../documents/requestedDocument';

export type DeliveryOutcome = 'shared' | 'cancelled' | 'downloaded';

/** Baixa o arquivo do documento (URL assinada) e devolve como File com nome e extensão. */
export async function fetchDocumentFile(token: string | null, doc: DocumentRecord): Promise<File> {
  const { downloadUrl } = await documentApi.getDownloadUrl(token, doc.id);
  const response = await fetch(downloadUrl);
  if (!response.ok) throw new Error(`download ${response.status}`);
  const blob = await response.blob();
  const type = doc.mimeType || blob.type || 'application/octet-stream';
  return new File([blob], shareFileName(doc.title, type), { type });
}

/** Prepara os arquivos um a um, avisando o progresso. Um erro interrompe a lista. */
export async function prepareFiles(
  token: string | null,
  docs: readonly DocumentRecord[],
  onProgress?: (done: number, total: number) => void,
): Promise<File[]> {
  const files: File[] = [];
  for (const doc of docs) {
    files.push(await fetchDocumentFile(token, doc));
    onProgress?.(files.length, docs.length);
  }
  return files;
}

function canShareAll(files: File[]): boolean {
  const nav = globalThis.navigator as Navigator | undefined;
  return Boolean(nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files }));
}

/**
 * Entrega os arquivos pela folha de compartilhar. Cancelar é quieto ('cancelled').
 * Sem suporte, ou recusado pelo navegador (toque que já passou), baixa cada um ('downloaded').
 * Outros erros sobem para a tela mostrar a mensagem.
 */
export async function deliverFiles(files: File[], text: string, title: string): Promise<DeliveryOutcome> {
  const downloadAll = (): DeliveryOutcome => {
    files.forEach(downloadFile);
    return 'downloaded';
  };
  if (!canShareAll(files)) return downloadAll();
  try {
    await navigator.share({ files, text, title });
    return 'shared';
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'AbortError') return 'cancelled';
    if (name === 'NotAllowedError') return downloadAll();
    throw err;
  }
}
