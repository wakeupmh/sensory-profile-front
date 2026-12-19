import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '../../i18n';
import { ToastProvider } from '../../context/ToastContext';
import DocumentUploadModal from './DocumentUploadModal';
import { presetExpiry, DOC_TYPE_PRESETS } from './docTypePresets';

const auth = vi.hoisted(() => ({ getToken: vi.fn(async () => 'tok') }));
vi.mock('../../context/AuthContext', () => ({ useAuthContext: () => auth }));

beforeAll(async () => {
  await i18n.changeLanguage('pt-BR');
});

describe('DocumentUploadModal: chips de tipo sugerem a validade', () => {
  it('escolher "Receita de remédio controlado" preenche a validade com 30 dias, e a família pode trocar', () => {
    const file = new File(['x'], 'receita.pdf', { type: 'application/pdf' });
    render(
      <ToastProvider>
        <DocumentUploadModal isOpen file={file} childId="c1" onClose={vi.fn()} onUploaded={vi.fn()} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Receita de remédio controlado' }));
    const date = document.querySelector('#docupload-validade') as HTMLInputElement;
    const preset = DOC_TYPE_PRESETS.find((p) => p.id === 'controlled_prescription')!;
    expect(date.value).toBe(presetExpiry(preset));

    fireEvent.change(date, { target: { value: '2030-01-01' } });
    expect(date.value).toBe('2030-01-01');
  });

  it('avisa antes do envio quando o PDF passa de 4,5 MB e oculta o toggle de leitura automática', () => {
    const bigPdf = new File([new Uint8Array(5 * 1024 * 1024)], 'laudo-grande.pdf', { type: 'application/pdf' });
    render(
      <ToastProvider>
        <DocumentUploadModal isOpen file={bigPdf} childId="c1" onClose={vi.fn()} onUploaded={vi.fn()} />
      </ToastProvider>,
    );
    expect(screen.getByRole('note')).toHaveTextContent('4.5 MB');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('avisa antes do envio quando a imagem passa de 3,75 MB e oculta o toggle de leitura automática', () => {
    const bigImg = new File([new Uint8Array(4 * 1024 * 1024)], 'foto-grande.png', { type: 'image/png' });
    render(
      <ToastProvider>
        <DocumentUploadModal isOpen file={bigImg} childId="c1" onClose={vi.fn()} onUploaded={vi.fn()} />
      </ToastProvider>,
    );
    expect(screen.getByRole('note')).toHaveTextContent('3.8 MB');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
