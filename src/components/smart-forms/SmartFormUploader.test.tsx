import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import SmartFormUploader from './SmartFormUploader';

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('SmartFormUploader — viagem do barco durante a leitura', () => {
  it('mostra o envio página a página e o barco no início do caminho', () => {
    render(
      <SmartFormUploader
        childName="a criança"
        error={null}
        onStartUpload={vi.fn()}
        progress={{ stage: 'uploading', uploadedPages: 1, parsedPages: 0, totalPages: 10 }}
      />,
    );
    expect(screen.getByText('Enviando página 1 de 10…')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Progresso da leitura do formulário' });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeLessThan(15);
  });

  it('diz qual página a IA está lendo e troca a frase de calma devagar', () => {
    vi.useFakeTimers();
    try {
      render(
        <SmartFormUploader
          childName="a criança"
          error={null}
          onStartUpload={vi.fn()}
          progress={{ stage: 'identifying', parsedPages: 3, totalPages: 10 }}
        />,
      );
      expect(screen.getByText('Lendo a página 4 de 10…')).toBeInTheDocument();
      expect(screen.getByText(/a Vela está lendo com calma/)).toBeInTheDocument();
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(screen.getByText(/Formulários longos levam um pouco mais/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
