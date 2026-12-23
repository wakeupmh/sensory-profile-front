import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../context/ToastContext';
import PrintNudgeModal from './PrintNudgeModal';
import * as pdfExport from './pdfExport';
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
          target: { page: 1, box: { x: 0.25, y: 0.1, w: 0.6, h: 0.03 } },
        },
        {
          id: 'f2',
          label: 'Endereço',
          originalLabel: 'Endereço:',
          type: 'text',
          target: { page: 1, box: { x: 0.25, y: 0.2, w: 0.6, h: 0.03 } },
        },
      ],
    },
  ],
};

describe('PrintNudgeModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(8),
        headers: { get: () => 'application/pdf' },
      })),
    );
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf');
    URL.revokeObjectURL = vi.fn();
  });

  it('defaults to safe_packet even when mounted closed with empty answers, then answered and opened', async () => {
    const genSpy = vi.spyOn(pdfExport, 'generateFilledPdf').mockResolvedValue({
      bytes: new Uint8Array([1, 2, 3]),
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' }),
      effectiveMode: 'safe_packet',
      quality: {
        passed: false,
        recommendedMode: 'safe_packet',
        reasons: ['failed_pages'],
        failedPages: [3],
        unreadPages: [],
        metrics: {
          answeredCount: 2,
          acroformAvailableCount: 0,
          acroformValidUniqueCount: 0,
          acroformDuplicateCount: 0,
          acroformHallucinatedCount: 0,
          overlayCandidateCount: 2,
          leftMarginRiskCount: 0,
          overlappingPairs: 0,
          missingBoxCount: 0,
          wideCheckboxCount: 0,
        },
      },
      stats: {
        acroformFilled: 0,
        acroformOverwritesPrevented: 0,
        overlayDrawn: 0,
        summaryFieldsWritten: 2,
        clippedFields: 0,
        skipped: 0,
        failedPagesCount: 1,
      },
    });

    const cleanSchema: SmartFormSchema = {
      ...schemaWithFailedPage,
      failedPages: undefined,
    };

    const { rerender } = render(
      <ToastProvider>
        <PrintNudgeModal
          open={false}
          onClose={vi.fn()}
          title="Ficha Escolar Arujá"
          childName="Lucas Oliveira Teste"
          schema={cleanSchema}
          answers={{}}
          layoutOverrides={{}}
          onChangeLayoutOverrides={vi.fn()}
          sourceUrl="https://example.com/form.pdf"
          sourceMime="application/pdf"
          pageUrls={['https://example.com/p1.jpg']}
        />
      </ToastProvider>,
    );

    // Now the caregiver answers the form and opens the print modal
    rerender(
      <ToastProvider>
        <PrintNudgeModal
          open
          onClose={vi.fn()}
          title="Ficha Escolar Arujá"
          childName="Lucas Oliveira Teste"
          schema={cleanSchema}
          answers={{ f1: 'Lucas Oliveira Teste', f2: 'Rua das Acácias, 140' }}
          layoutOverrides={{}}
          onChangeLayoutOverrides={vi.fn()}
          sourceUrl="https://example.com/form.pdf"
          sourceMime="application/pdf"
          pageUrls={['https://example.com/p1.jpg']}
        />
      </ToastProvider>,
    );

    expect(
      screen.getByText(/mantém o original intacto e anexa uma folha limpa/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Baixar PDF/i }));
    await waitFor(() => expect(genSpy).toHaveBeenCalledTimes(1));
    expect(genSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        exportMode: 'safe_packet',
      }),
    );
  });

  it('shows failed-page alert and warns on screen when manual overlay reports clipped, duplicate, or skipped fields', async () => {
    vi.spyOn(pdfExport, 'generateFilledPdf').mockResolvedValue({
      bytes: new Uint8Array([1, 2, 3]),
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' }),
      effectiveMode: 'overlay',
      quality: {
        passed: false,
        recommendedMode: 'safe_packet',
        reasons: ['failed_pages'],
        failedPages: [3],
        unreadPages: [],
        metrics: {
          answeredCount: 2,
          acroformAvailableCount: 0,
          acroformValidUniqueCount: 0,
          acroformDuplicateCount: 0,
          acroformHallucinatedCount: 0,
          overlayCandidateCount: 2,
          leftMarginRiskCount: 0,
          overlappingPairs: 0,
          missingBoxCount: 0,
          wideCheckboxCount: 0,
        },
      },
      stats: {
        acroformFilled: 0,
        acroformOverwritesPrevented: 1,
        overlayDrawn: 1,
        summaryFieldsWritten: 0,
        clippedFields: 2,
        skipped: 1,
        failedPagesCount: 1,
      },
    });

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

    expect(screen.getByRole('alert')).toHaveTextContent(/página\(s\) 3/i);

    // Explicitly switch to manual overlay mode and export
    fireEvent.click(screen.getByRole('button', { name: /Ajustar sobre o original/i }));
    fireEvent.click(screen.getByRole('button', { name: /Baixar PDF/i }));

    await waitFor(() => {
      const alerts = screen.getAllByRole('alert');
      const overlayAlert = alerts.find((el) => /não couberam perfeitamente/i.test(el.textContent || ''));
      expect(overlayAlert).toBeTruthy();
      expect(overlayAlert).toHaveTextContent(/2 resposta\(s\) cortada\(s\)/i);
      expect(overlayAlert).toHaveTextContent(/1 sobrescrita\(s\) AcroForm evitada\(s\)/i);
      expect(overlayAlert).toHaveTextContent(/1 campo\(s\) sem posição pulado\(s\)/i);
    });
  });
});
