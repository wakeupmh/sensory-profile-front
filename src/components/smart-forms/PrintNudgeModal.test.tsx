import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ToastProvider } from '../../context/ToastContext';
import PrintNudgeModal from './PrintNudgeModal';
import type { SmartFormSchema } from '../../types/smartForms';

const schemaWithFailedPage: SmartFormSchema = {
  formTitle: 'Ficha Escolar Arujá',
  failedPages: [{ page: 3, reason: 'parse_error' }],
  sections: [
    {
      id: 's1',
      title: 'Identificação',
      pageStart: 1,
      fields: [
        {
          id: 'f1',
          label: 'Nome',
          originalLabel: 'Nome:',
          type: 'text',
          target: { page: 1, box: { x: 0.05, y: 0.1, w: 0.6, h: 0.03 } },
        },
        {
          id: 'f2',
          label: 'Endereço',
          originalLabel: 'Endereço:',
          type: 'text',
          target: { page: 1, box: { x: 0.05, y: 0.11, w: 0.6, h: 0.03 } },
        },
      ],
    },
  ],
};

describe('PrintNudgeModal', () => {
  it('defaults to safe packet notice and renders failed-page alert when overlay fails quality gate', () => {
    render(
      <ToastProvider>
        <PrintNudgeModal
          open
          onClose={vi.fn()}
          title="Ficha Escolar Arujá"
          childName="Lucas Oliveira Teste"
          schema={schemaWithFailedPage}
          answers={{ f1: 'Lucas Oliveira Teste', f2: 'Rua das Acácias, 140' }}
          layoutOverrides={{}}
          onChangeLayoutOverrides={vi.fn()}
          sourceUrl="https://example.com/form.pdf"
          sourceMime="application/pdf"
          pageUrls={['https://example.com/p1.jpg', 'https://example.com/p2.jpg', 'https://example.com/p3.jpg']}
        />
      </ToastProvider>,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/página\(s\) 3/i);
    expect(
      screen.getByText(/mantém o original intacto e anexa uma folha limpa/i),
    ).toBeInTheDocument();
  });
});
