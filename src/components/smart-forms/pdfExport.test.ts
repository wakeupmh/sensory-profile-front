import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFName, PDFRawStream, StandardFonts } from 'pdf-lib';
import {
  A4_HEIGHT_PT,
  A4_WIDTH_PT,
  evaluateOverlayQuality,
  fitImageToA4Points,
  generateFilledPdf,
  inspectPdfBytes,
  normalizeWinAnsiText,
  normalizedBoxToPdfRect,
  wrapTextToWidth,
} from './pdfExport';
import type { SmartFormSchema } from '../../types/smartForms';

// Minimal valid 1x1 PNG data URL for signature tests
const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1];
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

/** Extracts decoded PDF page text from FlateDecode/raw content streams (decodes hex Tj). */
function extractPageText(doc: PDFDocument, pageIndex: number): string {
  const page = doc.getPage(pageIndex);
  const contents = page.node.get(PDFName.of('Contents'));
  const refs =
    contents && 'asArray' in contents && typeof contents.asArray === 'function'
      ? contents.asArray()
      : contents
        ? [contents]
        : [];
  let combined = '';
  for (const ref of refs) {
    const obj = doc.context.lookup(ref);
    if (obj instanceof PDFRawStream) {
      const raw = Buffer.from(obj.contents);
      const filter = obj.dict.get(PDFName.of('Filter'));
      const isFlate = filter && filter.toString().includes('FlateDecode');
      try {
        combined += (isFlate ? inflateSync(raw) : raw).toString('latin1');
      } catch {
        combined += raw.toString('latin1');
      }
    }
  }
  const hexMatches = combined.match(/<([0-9A-Fa-f]+)>\s*Tj/g) ?? [];
  const decodedHex = hexMatches
    .map((m) => {
      const hex = /<([0-9A-Fa-f]+)>/.exec(m)?.[1] ?? '';
      return Buffer.from(hex, 'hex').toString('latin1');
    })
    .join('\n');
  return `${combined}\n${decodedHex}`;
}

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

async function buildFlatPdf(pageCount = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    doc.addPage([600, 800]);
  }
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

  it('normalizes phone photo dimensions to A4 points while preserving aspect ratio', () => {
    const portrait = fitImageToA4Points(1400, 1980);
    expect(portrait.width).toBeCloseTo(A4_WIDTH_PT, 0);
    expect(portrait.height).toBeLessThanOrEqual(A4_HEIGHT_PT + 0.1);

    const landscape = fitImageToA4Points(2000, 1000);
    expect(landscape.width).toBeCloseTo(A4_HEIGHT_PT, 0);
    expect(landscape.height).toBeCloseTo(A4_HEIGHT_PT / 2, 0);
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

  it('preserves Portuguese diacritics and transliterates extended Latin letters like Ł without silent deletion', () => {
    expect(normalizeWinAnsiText('João — Atenção 🌟 “Calmo”')).toBe('João - Atenção  "Calmo"');
    expect(normalizeWinAnsiText('Łódź · Şahin · Český · Đorđe')).toBe('Lódz · Sahin · Ceský · Dorde');
  });

  it('wraps text and unbroken long tokens cleanly within target box width', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = wrapTextToWidth('Acompanhamento terapêutico semanal com fonoaudiologia', font, 10, 120);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(120);
    }

    const longTokenLines = wrapTextToWidth('SUPERLONGUNBROKENCODE0123456789ABCDEF', font, 10, 60);
    expect(longTokenLines.length).toBeGreaterThan(2);
    for (const line of longTokenLines) {
      expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(60);
    }
  });

  it('never passes overlay quality with zero answers or with 1-2 left-margin answers', () => {
    const schema: SmartFormSchema = {
      formTitle: 'Ficha',
      sections: [
        {
          id: 's1',
          title: 'Dados',
          fields: [
            { id: 'f1', label: 'Nome', type: 'text', target: { page: 1, box: { x: 0.08, y: 0.2, w: 0.6, h: 0.03 } } },
            { id: 'f2', label: 'Cidade', type: 'text', target: { page: 1, box: { x: 0.09, y: 0.3, w: 0.5, h: 0.03 } } },
          ],
        },
      ],
    };

    const emptyQ = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      schema,
      answers: {},
    });
    expect(emptyQ.passed).toBe(false);
    expect(emptyQ.reasons).toContain('no_answers');
    expect(emptyQ.recommendedMode).toBe('safe_packet');

    const oneAnsQ = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: 'Lucas' },
    });
    expect(oneAnsQ.passed).toBe(false);
    expect(oneAnsQ.reasons).toContain('left_margin_label_collision');

    const twoAnsQ = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: 'Lucas', f2: 'São Paulo' },
    });
    expect(twoAnsQ.passed).toBe(false);
    expect(twoAnsQ.reasons).toContain('left_margin_label_collision');
  });

  it('defaults generateFilledPdf auto mode to safe_packet even for clean AcroForm PDFs', async () => {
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

    const autoResult = await generateFilledPdf({
      sourceBytes: acroBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: 'Lucas Silva', f2: true },
    });

    expect(autoResult.effectiveMode).toBe('safe_packet');
    expect(autoResult.stats.acroformFilled).toBe(0);
    expect(autoResult.stats.summaryFieldsWritten).toBe(2);
    const reloaded = await PDFDocument.load(autoResult.bytes);
    expect(reloaded.getPageCount()).toBe(2);
  });

  it('fills native AcroForm fields when overlay mode is explicitly selected, without duplicating or corrupting form', async () => {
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
      exportMode: 'overlay',
      flatten: true,
    });

    expect(result.effectiveMode).toBe('overlay');
    expect(result.quality.passed).toBe(true);
    expect(result.stats).toMatchObject({
      acroformFilled: 2,
      acroformOverwritesPrevented: 0,
      overlayDrawn: 0,
      skipped: 0,
    });
    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getForm().getTextField('child_name').getText()).toBe('Lucas Silva');
    expect(reloaded.getForm().getTextField('child_name').isReadOnly()).toBe(true);
    expect(reloaded.getForm().getCheckBox('consent_ok').isChecked()).toBe(true);
  });

  it('prevents duplicate AcroForm overwrites when overlay mode is forced', async () => {
    const acroBytes = await buildAcroformPdf();
    const schema: SmartFormSchema = {
      formTitle: 'Copass',
      sections: [
        {
          id: 's1',
          title: 'Dados',
          fields: [
            { id: 'f1', label: 'Nome p1', type: 'text', acroformFieldName: 'child_name' },
            { id: 'f2', label: 'Nome duplicado p4', type: 'text', acroformFieldName: 'child_name' },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: acroBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: {
        f1: 'Valor Correto',
        f2: 'Valor Errado Pagina 4',
      },
      exportMode: 'overlay',
      flatten: false,
    });

    expect(result.quality.passed).toBe(false);
    expect(result.quality.reasons).toContain('acroform_duplicates');
    expect(result.stats.acroformFilled).toBe(1);
    expect(result.stats.acroformOverwritesPrevented).toBe(1);
    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getForm().getTextField('child_name').getText()).toBe('Valor Correto');
  });

  it('paginates a 900-word answer across summary pages without losing the last word', async () => {
    const flatBytes = await buildFlatPdf(1);
    const words = Array.from({ length: 899 }, (_, i) => `palavra${i + 1}`);
    words.push('ULTIMAPALAVRA900');
    const longAnswer = words.join(' ');

    const schema: SmartFormSchema = {
      formTitle: 'Relatório Extenso',
      sections: [
        {
          id: 's1',
          title: 'História Clínica',
          fields: [
            { id: 'f1', label: 'Relato completo', originalLabel: 'Relato completo:', type: 'textarea' },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: flatBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: longAnswer },
      exportMode: 'safe_packet',
    });

    const reloaded = await PDFDocument.load(result.bytes);
    // 1 original page + at least 2 summary pages for 900 words
    expect(reloaded.getPageCount()).toBeGreaterThanOrEqual(3);

    const lastPageIdx = reloaded.getPageCount() - 1;
    const lastText = extractPageText(reloaded, lastPageIdx);
    expect(lastText).toContain('ULTIMAPALAVRA900');
  });

  it('paginates a label longer than one page without clipping the end of the label or the answer', async () => {
    const flatBytes = await buildFlatPdf(1);
    const labelWords = Array.from({ length: 699 }, (_, i) => `enunciado${i + 1}`);
    labelWords.push('ULTIMAPALAVRAROTULO');
    const longLabel = labelWords.join(' ');

    const schema: SmartFormSchema = {
      formTitle: 'Enunciado Extenso',
      sections: [
        {
          id: 's1',
          title: 'Termo',
          fields: [
            { id: 'f1', label: longLabel, originalLabel: longLabel, type: 'text' },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: flatBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: 'RESPOSTAFINALOK' },
      exportMode: 'safe_packet',
    });

    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getPageCount()).toBeGreaterThanOrEqual(3);
    const allSummaryText = Array.from({ length: reloaded.getPageCount() - 1 }, (_, i) =>
      extractPageText(reloaded, i + 1),
    ).join('\n');
    expect(allSummaryText).toContain('ULTIMAPALAVRAROTULO');
    expect(allSummaryText).toContain('RESPOSTAFINALOK');
  });

  it('marks bundled multi-photo PDFs as unrectified_photo via sourceOrigin or sourceFilename', () => {
    const schemaWithOrigin: SmartFormSchema = {
      formTitle: 'Fotos',
      sourceOrigin: 'photo',
      sections: [
        {
          id: 's1',
          title: 'Dados',
          fields: [
            { id: 'f1', label: 'Nome', type: 'text', target: { page: 1, box: { x: 0.25, y: 0.2, w: 0.5, h: 0.04 } } },
          ],
        },
      ],
    };

    const qByOrigin = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      schema: schemaWithOrigin,
      answers: { f1: 'Lucas' },
    });
    expect(qByOrigin.passed).toBe(false);
    expect(qByOrigin.reasons).toContain('unrectified_photo');

    const legacySchema: SmartFormSchema = { ...schemaWithOrigin, sourceOrigin: undefined };
    const qByFilename = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      sourceFilename: 'smart-form-photos.pdf',
      schema: legacySchema,
      answers: { f1: 'Lucas' },
    });
    expect(qByFilename.passed).toBe(false);
    expect(qByFilename.reasons).toContain('unrectified_photo');
  });

  it('defaults to safe_packet (original intact + clean A4 Q&A sheet) when overlay fails quality gate', async () => {
    const flatBytes = await buildFlatPdf(3);
    const schema: SmartFormSchema = {
      formTitle: 'Ficha Escolar Arujá',
      failedPages: [{ page: 3, reason: 'parse_error' }],
      sections: [
        {
          id: 's1',
          title: 'Identificação',
          pageStart: 1,
          fields: [
            { id: 'f1', label: 'Nome', originalLabel: 'Nome:', type: 'text', target: { page: 1, box: { x: 0.05, y: 0.1, w: 0.6, h: 0.03 } } },
            { id: 'f2', label: 'Endereço', originalLabel: 'Endereço:', type: 'text', target: { page: 1, box: { x: 0.05, y: 0.11, w: 0.6, h: 0.03 } } },
            { id: 'f3', label: 'Cidade', originalLabel: 'Cidade:', type: 'text', target: { page: 1, box: { x: 0.05, y: 0.18, w: 0.6, h: 0.03 } } },
            { id: 'f4', label: 'Conduta clínica', originalLabel: 'CONDUTA:', audience: 'professional', type: 'textarea', target: { page: 2, box: { x: 0.05, y: 0.25, w: 0.7, h: 0.08 } } },
            { id: 'f5', label: 'Assinatura', originalLabel: 'Assinatura:', type: 'signature', target: { page: 2, box: { x: 0.1, y: 0.8, w: 0.5, h: 0.01 } } },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceBytes: flatBytes,
      sourceMime: 'application/pdf',
      schema,
      answers: {
        f1: 'Lucas Oliveira Teste',
        f2: 'Rua das Flores, 123',
        f3: 'São Paulo',
        f4: 'Acompanhamento fonoaudiológico 2x por semana.',
        f5: TINY_PNG_DATA_URL,
      },
      childName: 'Lucas Oliveira Teste',
    });

    expect(result.effectiveMode).toBe('safe_packet');
    expect(result.quality.passed).toBe(false);
    expect(result.quality.reasons).toContain('failed_pages');
    expect(result.quality.reasons).toContain('overlapping_boxes');
    expect(result.quality.reasons).toContain('left_margin_label_collision');
    expect(result.stats.summaryFieldsWritten).toBe(5);
    expect(result.stats.overlayDrawn).toBe(0);
    expect(result.stats.failedPagesCount).toBe(1);

    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getPageCount()).toBeGreaterThanOrEqual(4);
    const appendedSize = reloaded.getPage(3).getSize();
    expect(appendedSize.width).toBeCloseTo(A4_WIDTH_PT, 1);
    expect(appendedSize.height).toBeCloseTo(A4_HEIGHT_PT, 1);
  });

  it('normalizes photo uploads to A4 and defaults them to safe_packet', async () => {
    const pngBytes = dataUrlToBytes(TINY_PNG_DATA_URL);
    const schema: SmartFormSchema = {
      formTitle: 'Foto de formulário',
      sections: [
        {
          id: 's1',
          title: 'Dados',
          fields: [
            { id: 'f1', label: 'Nome', type: 'text', target: { page: 1, box: { x: 0.25, y: 0.2, w: 0.5, h: 0.04 } } },
          ],
        },
      ],
    };

    const result = await generateFilledPdf({
      sourceMime: 'image/png',
      pageImages: [{ bytes: pngBytes, mimeType: 'image/png' }],
      schema,
      answers: { f1: 'Lucas Oliveira Teste' },
    });

    expect(result.effectiveMode).toBe('safe_packet');
    expect(result.quality.reasons).toContain('unrectified_photo');
    const reloaded = await PDFDocument.load(result.bytes);
    expect(reloaded.getPageCount()).toBe(2);
    expect(reloaded.getPage(0).getSize().width).toBeCloseTo(A4_WIDTH_PT, 0);
  });

  it('draws Tier 2 coordinate overlays and option checkmarks when overlay mode is explicitly selected', async () => {
    const flatBytes = await buildFlatPdf();
    const schema: SmartFormSchema = {
      formTitle: 'Anamnese clínica',
      sections: [
        {
          id: 's1',
          title: 'Clínica',
          fields: [
            {
              id: 'f1',
              label: 'Observações',
              type: 'textarea',
              target: { page: 1, box: { x: 0.25, y: 0.15, w: 0.65, h: 0.12 } },
            },
            {
              id: 'f2',
              label: 'Usa medicação?',
              type: 'single_choice',
              options: [
                { value: 'yes', label: 'Sim', box: { x: 0.2, y: 0.35, w: 0.03, h: 0.025 } },
                { value: 'no', label: 'Não', box: { x: 0.35, y: 0.35, w: 0.03, h: 0.025 } },
              ],
            },
            {
              id: 'f3',
              label: 'Alergia?',
              type: 'boolean',
              target: { page: 1, box: { x: 0.2, y: 0.45, w: 0.03, h: 0.025 } },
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
        f3: false,
      },
      exportMode: 'overlay',
    });

    expect(result.effectiveMode).toBe('overlay');
    expect(result.quality.passed).toBe(true);
    expect(result.stats).toMatchObject({
      acroformFilled: 0,
      overlayDrawn: 3,
      clippedFields: 0,
      skipped: 0,
    });
    expect(result.bytes.byteLength).toBeGreaterThan(flatBytes.byteLength);
  });

  it('detects wide checkbox boxes and incomplete AcroForm coverage in quality gate', () => {
    const schema: SmartFormSchema = {
      formTitle: 'Humana',
      acroformFields: [{ name: 'Text1', type: 'text' }],
      sections: [
        {
          id: 's1',
          title: 'Planos',
          fields: [
            {
              id: 'f1',
              label: 'Planos',
              type: 'multi_choice',
              options: [
                { value: 'p1', label: 'MARINGA COM OBS', box: { x: 0.1, y: 0.2, w: 0.32, h: 0.02 } },
              ],
            },
          ],
        },
      ],
    };
    const q = evaluateOverlayQuality({
      sourceMime: 'application/pdf',
      schema,
      answers: { f1: ['p1'] },
    });
    expect(q.passed).toBe(false);
    expect(q.reasons).toContain('wide_checkbox_boxes');
    expect(q.reasons).toContain('acroform_incomplete');
  });
});
