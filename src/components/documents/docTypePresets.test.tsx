import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import DocumentTypeChips from './DocumentTypeChips';
import { DOC_TYPE_PRESETS, presetExpiry } from './docTypePresets';
import { documentDisplayName, childFirstName, shareFileName } from './requestedDocument';

const TODAY = new Date(2026, 11, 14);

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('presetExpiry', () => {
  const byId = (id: string) => DOC_TYPE_PRESETS.find((p) => p.id === id)!;

  it('receita de controlado: 30 dias', () => {
    expect(presetExpiry(byId('controlled_prescription'), TODAY)).toBe('2027-01-13');
  });
  it('laudo: 12 meses', () => {
    expect(presetExpiry(byId('report'), TODAY)).toBe('2027-12-14');
  });
  it('relatório de terapia: 6 meses', () => {
    expect(presetExpiry(byId('therapy_report'), TODAY)).toBe('2027-06-14');
  });
  it('carteira CIPTEA: 5 anos', () => {
    expect(presetExpiry(byId('ciptea'), TODAY)).toBe('2031-12-14');
  });
  it('segura o fim do mês ao somar meses', () => {
    expect(presetExpiry({ id: 'therapy_report', months: 6 }, new Date(2026, 7, 31))).toBe('2027-02-28');
  });
});

describe('DocumentTypeChips', () => {
  it('ao escolher um tipo, entrega a data sugerida e o texto de ajuda', () => {
    const onPick = vi.fn();
    render(<DocumentTypeChips onPick={onPick} today={TODAY} />);
    fireEvent.click(screen.getByRole('button', { name: 'Laudo' }));
    expect(onPick).toHaveBeenCalledWith('2027-12-14', expect.objectContaining({ id: 'report' }));
    expect(screen.getByText('Escolas e planos costumam pedir laudo recente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Laudo' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('mostra os quatro tipos com os nomes certos', () => {
    render(<DocumentTypeChips onPick={vi.fn()} />);
    for (const name of ['Receita de remédio controlado', 'Laudo', 'Relatório de terapia', 'Carteira CIPTEA']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});

describe('frase pronta para pedido de documento', () => {
  it('tira a extensão e o primeiro nome', () => {
    expect(documentDisplayName('laudo.pdf')).toBe('laudo');
    expect(childFirstName('Ana Clara Souza')).toBe('Ana');
    expect(childFirstName(null)).toBe('');
  });

  it('mantém o nome quando não há extensão', () => {
    expect(documentDisplayName('Relatório de terapia')).toBe('Relatório de terapia');
  });

  it('o arquivo enviado sempre tem extensão', () => {
    expect(shareFileName('Laudo', 'application/pdf')).toBe('Laudo.pdf');
    expect(shareFileName('laudo.PDF', 'application/pdf')).toBe('laudo.PDF');
    expect(shareFileName('foto.jpeg', 'image/jpeg')).toBe('foto.jpeg');
    expect(shareFileName('Receita', 'image/jpeg')).toBe('Receita.jpg');
    expect(shareFileName('nota', 'text/plain')).toBe('nota');
  });
});
