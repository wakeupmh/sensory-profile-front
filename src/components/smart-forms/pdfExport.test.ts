import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import {
  generateFilledPdf,
  inspectPdfBytes,
  normalizeWinAnsiText,
  normalizedBoxToPdfRect,
  wrapTextToWidth,
} from './pdfExport';
import type { SmartFormSchema } from '../../types/smartForms';

async function buildAcroformPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const form = doc.getForm();

  const nameField = form.createTextField('child_name');
  nameField.setText('');
  nameField.addToPage(page, { x: 50, y: 700, width: 200, height: 24 });

  const consentBox = form.createCheckBox('consent_ok');
  consentBox.addToPage(page, { x: 50, y: 650, width: 16, height: 16 });

  return Uint8Array.from(await doc.save());
}

async function buildFlatPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([600, 800]);
  return Uint8Array.from(await doc.save());
}

describe('pdfExport', () => {
  it('detects native AcroForm fields vs flat PDFs', async () => {
    const acroBytes = await buildAcroformPdf();
    const flatBytes = await buildFlatPdf();

    const acroMeta = await inspectPdfBytes(acroBytes);
    expect(acroMeta.pageCount).toBe(1);
    expect(acroMeta.hasAcroform).toBe(true);
    expect(acroMeta.acroformFields).toEqual([
      { name: 'child_name', type: 'text' },
      { name: 'consent_ok', type: 'checkbox' },
    ]);

    const flatMeta = await inspectPdfBytes(flatBytes);
    expect(flatMeta.pageCount).toBe(1);
    expect(flatMeta.hasAcroform).toBe(false);
    expect(flatMeta.acroformFields).toEqual([]);
  });

  it('converts top-left normalized boxes to bottom-left PDF coordinates with nudge offsets', () => {
    const rect = normalizedBoxToPdfRect(
      { x: 0.1, y: 0.2, w: 0.5, h: 0.1 },
      600,
      800,
      { dx: 0.05, dy: -0.05 },
    );
    expect(rect.x).toBeCloseTo(90, 4);
    expect(rect.y).toBeCloseTo(600, 4);
    expect(rect.width).toBeCloseTo(300, 4);
    expect(rect.height).toBeCloseTo(80, 4);
  });

  it('preserves Portuguese diacritics while stripping unsupported WinAnsi symbols', () => {
    expect(normalizeWinAnsiText('João — Atenção 🌟 “Calmo”')).toBe('João - Atenção  "Calmo"');
  });

  it('wraps text cleanly within target box width', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = wrapTextToWidth('Acompanhamento terapêutico semanal com fonoaudiologia', font, 10, 120);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(120);
    }
  });

  it('fills Tier 1 AcroForm fields natively and flattens', async () => {
    const acroBytes = await buildAcroformPdf();
    const schema: SmartFormSchema = {
      formTitle: 'Ficha Escolar',
      sections: [
        {
          id: 's1',
          title: 'Dados',
          fields: [
            { id: 'f1', label: 'Nome', type: 'text', acroformFieldName: 'child_name' },
            { id: 'f2', label: 'Autorizo', type: 'boolean', acroformFieldName: 'consent_ok' },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: acroBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: {
        f1: 'Lucas Silva',
        f2: true,
      },
      flatten: false,
    });

    expect(result.stats).toEqual({ acroformFilled: 2, overlayDrawn: 0, skipped: 0 });
    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getForm().getTextField('child_name').getText()).toBe('Lucas Silva');
    expect(reloaded.getForm().getCheckBox('consent_ok').isChecked()).toBe(true);
  });

  it('draws Tier 2 coordinate overlays and option checkmarks on flat PDFs', async () => {
    const flatBytes = await buildFlatPdf();
    const schema: SmartFormSchema = {
      formTitle: 'Anamnese Clínica',
      sections: [
        {
          id: 's1',
          title: 'Clínica',
          fields: [
            {
              id: 'f1',
              label: 'Observações',
              type: 'textarea',
              target: { page: 1, box: { x: 0.1, y: 0.15, w: 0.7, h: 0.12 } },
            },
            {
              id: 'f2',
              label: 'Usa medicação?',
              type: 'single_choice',
              options: [
                { value: 'yes', label: 'Sim', box: { x: 0.1, y: 0.35, w: 0.03, h: 0.025 } },
                { value: 'no', label: 'Não', box: { x: 0.25, y: 0.35, w: 0.03, h: 0.025 } },
              ],
            },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: flatBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: {
        f1: 'Sensibilidade auditiva moderada, usa abafador na escola.',
        f2: 'yes',
      },
    });

    expect(result.stats).toEqual({ acroformFilled: 0, overlayDrawn: 2, skipped: 0 });
    expect(result.bytes.byteLength).toBeGreaterThan(flatBytes.byteLength);
  });
});
