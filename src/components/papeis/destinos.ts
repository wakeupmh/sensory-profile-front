import type { DocumentRecord } from '../../types/documents';
import { documentDisplayName, childFirstName } from '../documents/requestedDocument';
import { containsKeyword, normalizeForMatch } from './text';

export const DESTINOS = ['escola', 'medico', 'terapeuta', 'plano', 'inss'] as const;
export type Destino = (typeof DESTINOS)[number];

export function isDestino(value: string | null | undefined): value is Destino {
  return (DESTINOS as readonly string[]).includes(value ?? '');
}

/** Palavras-chave por destino: o documento com uma delas vem marcado. */
export const DESTINO_KEYWORDS: Record<Destino, readonly string[]> = {
  escola: ['laudo', 'relatorio', 'PEI', 'plano'],
  medico: ['exame', 'receita', 'laudo', 'relatorio'],
  terapeuta: ['laudo', 'relatorio', 'avaliacao'],
  plano: ['laudo', 'pedido', 'relatorio', 'negativa', 'receita'],
  inss: ['laudo', 'relatorio', 'CIPTEA', 'identidade', 'CPF'],
};

/** Documentos que costumam servir ao destino, pelo título (sem acento e sem diferença de maiúsculas). */
export function suggestDocuments(docs: readonly DocumentRecord[], destino: Destino): DocumentRecord[] {
  const keywords = DESTINO_KEYWORDS[destino];
  return docs.filter((doc) => {
    const title = normalizeForMatch(doc.title);
    return keywords.some((keyword) => containsKeyword(title, keyword));
  });
}

/**
 * Frase pronta para enviar junto com os arquivos. `t` é o tradutor do app;
 * as chaves ficam em papeis.pacote.message.*.
 */
export function buildPackageMessage(
  t: (key: string, opts?: Record<string, unknown>) => string,
  input: { childName?: string | null; documentNames: readonly string[]; destino?: Destino | null },
): string {
  const child = childFirstName(input.childName);
  const head = child
    ? t('papeis.pacote.message.withChild', { child })
    : t('papeis.pacote.message.noChild');
  const purpose = input.destino ? t(`papeis.pacote.purpose.${input.destino}`) : '';
  const names = input.documentNames.map(documentDisplayName).join(t('papeis.pacote.message.separator'));
  const list = names ? t('papeis.pacote.message.list', { names }) : '';
  return `${head}${purpose}${list}.`;
}
