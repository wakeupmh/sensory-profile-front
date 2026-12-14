import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import type { DocumentRecord } from '../../types/documents';
import { buildPackageMessage, isDestino, suggestDocuments } from './destinos';

const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts) as string;

const doc = (id: string, title: string): DocumentRecord => ({
  id, childId: 'c1', title, mimeType: 'application/pdf', sizeBytes: 1, createdAt: '', updatedAt: '',
});

const docs = [
  doc('laudo', 'Laudo neuropediatra.pdf'),
  doc('receita', 'Receita de risperidona.pdf'),
  doc('relatorio', 'Relatório da terapia.pdf'),
  doc('pei', 'PEI 2026.pdf'),
  doc('ciptea', 'Carteira CIPTEA.jpg'),
  doc('foto', 'Foto do peixe.jpg'),
  doc('exame', 'Exame de sangue.pdf'),
];

const ids = (list: DocumentRecord[]) => list.map((d) => d.id);

describe('suggestDocuments', () => {
  it('escola pré-marca laudo, relatório, PEI e plano', () => {
    expect(ids(suggestDocuments(docs, 'escola'))).toEqual(['laudo', 'relatorio', 'pei']);
  });

  it('médico pré-marca exame, receita, laudo e relatório', () => {
    expect(ids(suggestDocuments(docs, 'medico'))).toEqual(['laudo', 'receita', 'relatorio', 'exame']);
  });

  it('INSS pré-marca CIPTEA além de laudo e relatório', () => {
    expect(ids(suggestDocuments(docs, 'inss'))).toEqual(['laudo', 'relatorio', 'ciptea']);
  });

  it('ignora acento e maiúsculas, e não casa PEI dentro de outra palavra', () => {
    expect(ids(suggestDocuments([doc('a', 'RELATÓRIO'), doc('b', 'peixe.jpg')], 'terapeuta'))).toEqual(['a']);
    expect(ids(suggestDocuments([doc('b', 'peixe.jpg')], 'escola'))).toEqual([]);
  });

  it('sem nenhum título conhecido, não pré-marca nada', () => {
    expect(suggestDocuments([doc('foto', 'Foto do peixe.jpg')], 'plano')).toEqual([]);
  });
});

describe('isDestino', () => {
  it('aceita só os cinco destinos', () => {
    expect(isDestino('escola')).toBe(true);
    expect(isDestino('inss')).toBe(true);
    expect(isDestino('outro')).toBe(false);
    expect(isDestino(null)).toBe(false);
  });
});

describe('buildPackageMessage', () => {
  it('monta a frase com o primeiro nome e os nomes sem extensão', () => {
    expect(buildPackageMessage(t, {
      childName: 'Lia Souza',
      documentNames: ['Laudo.pdf', 'Relatório da terapia'],
      destino: null,
    })).toBe('Olá. Seguem os documentos de Lia: Laudo, Relatório da terapia.');
  });

  it('inclui a finalidade do destino', () => {
    expect(buildPackageMessage(t, { childName: 'Lia', documentNames: ['laudo.pdf'], destino: 'escola' }))
      .toBe('Olá. Seguem os documentos de Lia para a escola: laudo.');
  });

  it('sem nome da criança, não deixa a frase pela metade', () => {
    expect(buildPackageMessage(t, { childName: null, documentNames: [], destino: 'medico' }))
      .toBe('Olá. Seguem os documentos para o médico.');
  });
});
