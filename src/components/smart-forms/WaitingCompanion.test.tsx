import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import WaitingCompanion from './WaitingCompanion';
import { foundQuestions } from './parseProgress';

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

const pages = [1, 2, 3].map((n) => ({ pageNumber: n, blob: new Blob(), previewUrl: `blob:p${n}`, width: 10, height: 14 }));

describe('WaitingCompanion — companhia enquanto a Vela lê', () => {
  it('mostra as perguntas achadas, a mais nova primeiro e com o nome da criança', () => {
    render(
      <WaitingCompanion
        childName="Lia Souza"
        pages={pages}
        progress={{ stage: 'translating', parsedPages: 3, totalPages: 3, foundQuestions: ['Nome', 'Data de nascimento', 'Escola', '{crianca} dorme bem?'] }}
      />,
    );
    expect(screen.getByText('4 perguntas encontradas até agora')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem').filter((li) => li.className.includes('sf-wait__question'));
    expect(items.map((li) => li.textContent)).toEqual(['Lia dorme bem?', 'Escola', 'Data de nascimento']);
  });

  it('marca as páginas lidas e a que está sendo lida', () => {
    const { container } = render(
      <WaitingCompanion childName="Lia" pages={pages} progress={{ stage: 'identifying', parsedPages: 1, totalPages: 3 }} />,
    );
    expect(screen.getByRole('list', { name: '1 de 3 páginas lidas' })).toBeInTheDocument();
    expect(container.querySelectorAll('.sf-wait__page--done')).toHaveLength(1);
    expect(container.querySelector('.sf-wait__page--reading img')?.getAttribute('src')).toBe('blob:p2');
  });

  it('sem nome, a dica fala de "a criança" sem tropeçar no português', () => {
    render(<WaitingCompanion childName="" pages={pages} progress={{ stage: 'identifying', parsedPages: 0, totalPages: 3 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Outra dica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Outra dica' }));
    expect(screen.getByText(/sabe sobre a criança vem pré-preenchido/)).toBeInTheDocument();
  });

  it('troca de dica sozinha ou no toque, e oferece respirar junto', () => {
    vi.useFakeTimers();
    try {
      render(<WaitingCompanion childName="Lia" pages={pages} progress={{ stage: 'identifying', parsedPages: 0, totalPages: 3 }} />);
      expect(screen.getByText(/uma pergunta por vez/)).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(9000);
      });
      expect(screen.getByText(/Toque em Ditar/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Outra dica' }));
      expect(screen.getByText(/sabe sobre Lia vem pré-preenchido/)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Respirar junto enquanto espera' }));
      expect(screen.getByText('Inspire…')).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(screen.getByText('Solte devagar…')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Parar de respirar junto' }));
      expect(screen.queryByText('Solte devagar…')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('foundQuestions prefers the plain version and skips empty labels', () => {
    expect(
      foundQuestions({ sections: [{ fields: [{ label: 'NOME COMPLETO', plainQuestion: 'Qual o nome de {crianca}?' }, { label: ' ' }, { label: 'Escola' }] }] }),
    ).toEqual(['Qual o nome de {crianca}?', 'Escola']);
    expect(foundQuestions(null)).toEqual([]);
  });
});
