import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFFont,
  PDFOptionList,
  PDFPage,
  PDFRadioGroup,
  PDFTextField,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import type {
  AcroformFieldDescriptor,
  NormalizedBox,
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormLayoutOverride,
  SmartFormSchema,
} from '../../types/smartForms';

export const SMART_FORM_MAX_BYTES = 25 * 1024 * 1024;
export const SMART_FORM_MAX_PAGES = 15;
const RENDER_MAX_WIDTH_PX = 1400;
const JPEG_QUALITY = 0.86;

export interface RasterizedPage {
  pageNumber: number;
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

export interface InspectedUpload {
  sourceFile: File;
  sourceMime: string;
  pageCount: number;
  hasAcroform: boolean;
  acroformFields: AcroformFieldDescriptor[];
  pages: RasterizedPage[];
}

export interface GenerateFilledPdfInput {
  sourceBytes?: Uint8Array | null;
  sourceMime: string;
  pageImages?: Array<{ bytes: Uint8Array; mimeType: string }>;
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  layoutOverrides?: Record<string, SmartFormLayoutOverride>;
  flatten?: boolean;
}

export interface GenerateFilledPdfResult {
  bytes: Uint8Array;
  blob: Blob;
  stats: {
    acroformFilled: number;
    overlayDrawn: number;
    skipped: number;
  };
}

let pdfWorkerConfigured = false;

async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfWorkerConfigured) {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    pdfWorkerConfigured = true;
  }
  return pdfjs;
}

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode page image'));
      },
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

export async function inspectPdfBytes(bytes: Uint8Array): Promise<{
  pageCount: number;
  hasAcroform: boolean;
  acroformFields: AcroformFieldDescriptor[];
}> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pageCount = doc.getPageCount();
  const form = doc.getForm();
  const rawFields = form.getFields();

  const acroformFields: AcroformFieldDescriptor[] = rawFields.map((field) => {
    const name = field.getName();
    if (field instanceof PDFTextField) return { name, type: 'text' };
    if (field instanceof PDFCheckBox) return { name, type: 'checkbox' };
    if (field instanceof PDFRadioGroup) return { name, type: 'radio', options: field.getOptions() };
    if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      return { name, type: 'dropdown', options: field.getOptions() };
    }
    return { name, type: 'other' };
  });

  return {
    pageCount,
    hasAcroform: acroformFields.length > 0,
    acroformFields,
  };
}

async function rasterizePdfPages(bytes: Uint8Array, pageCount: number): Promise<RasterizedPage[]> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const total = Math.min(pageCount, pdf.numPages, SMART_FORM_MAX_PAGES);
  const pages: RasterizedPage[] = [];

  // iOS Safari caps the memory all canvases may hold together; a 10-page PDF
  // kept ten full-size canvases alive until GC and could fail mid-way. Each
  // canvas is released as soon as its JPEG exists, and pdf.js frees its pages.
  try {
    for (let i = 1; i <= total; i += 1) {
      pages.push(await rasterizePdfPage(pdf, i));
    }
  } finally {
    void loadingTask.destroy();
  }

  return pages;
}

type PdfDoc = Awaited<ReturnType<Awaited<ReturnType<typeof getPdfJs>>['getDocument']>['promise']>;

async function rasterizePdfPage(pdf: PdfDoc, i: number): Promise<RasterizedPage> {
  {
    const page = await pdf.getPage(i);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(2, RENDER_MAX_WIDTH_PX / Math.max(1, unscaled.width));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const blob = await canvasToJpegBlob(canvas);
    const { width, height } = canvas;
    releaseCanvas(canvas);
    page.cleanup();
    return { pageNumber: i, blob, previewUrl: URL.createObjectURL(blob), width, height };
  }
}

function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

async function rasterizeImageFile(file: File, pageNumber: number): Promise<RasterizedPage> {
  const bitmap = typeof createImageBitmap === 'function' ? await createImageBitmap(file) : null;
  let width: number;
  let height: number;
  const canvas = document.createElement('canvas');

  if (bitmap) {
    const ratio = bitmap.width > RENDER_MAX_WIDTH_PX ? RENDER_MAX_WIDTH_PX / bitmap.width : 1;
    width = Math.max(1, Math.round(bitmap.width * ratio));
    height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Invalid image file'));
        el.src = objectUrl;
      });
      const ratio = img.naturalWidth > RENDER_MAX_WIDTH_PX ? RENDER_MAX_WIDTH_PX / img.naturalWidth : 1;
      width = Math.max(1, Math.round(img.naturalWidth * ratio));
      height = Math.max(1, Math.round(img.naturalHeight * ratio));
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      ctx.drawImage(img, 0, 0, width, height);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const blob = await canvasToJpegBlob(canvas);
  releaseCanvas(canvas);
  return {
    pageNumber,
    blob,
    previewUrl: URL.createObjectURL(blob),
    width,
    height,
  };
}

/**
 * Inspects a single PDF or 1..15 photo files, validates limits, detects any native
 * AcroForm fields, and renders normalized page JPEGs for AI Vision + preview.
 */
export async function inspectAndRasterizeFiles(files: File[]): Promise<InspectedUpload> {
  if (files.length === 0) {
    throw new Error('NO_FILES');
  }

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  if (totalSize > SMART_FORM_MAX_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }

  const pdfFiles = files.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
  if (pdfFiles.length > 0) {
    if (files.length > 1) {
      throw new Error('MIXED_PDF_AND_IMAGES');
    }
    const pdfFile = pdfFiles[0];
    const bytes = new Uint8Array(await pdfFile.arrayBuffer());
    const meta = await inspectPdfBytes(bytes);
    if (meta.pageCount > SMART_FORM_MAX_PAGES) {
      throw new Error('TOO_MANY_PAGES');
    }
    const pages = await rasterizePdfPages(bytes, meta.pageCount);
    return {
      sourceFile: pdfFile,
      sourceMime: 'application/pdf',
      pageCount: meta.pageCount,
      hasAcroform: meta.hasAcroform,
      acroformFields: meta.acroformFields,
      pages,
    };
  }

  if (files.length > SMART_FORM_MAX_PAGES) {
    throw new Error('TOO_MANY_PAGES');
  }

  const pages: RasterizedPage[] = [];
  for (let i = 0; i < files.length; i += 1) {
    const f = files[i];
    if (!f.type.startsWith('image/')) {
      throw new Error('UNSUPPORTED_TYPE');
    }
    pages.push(await rasterizeImageFile(f, i + 1));
  }

  let sourceFile = files[0];
  let sourceMime = files[0].type || 'image/jpeg';
  if (files.length > 1) {
    const assembled = await PDFDocument.create();
    for (const page of pages) {
      const jpgBytes = new Uint8Array(await page.blob.arrayBuffer());
      const img = await assembled.embedJpg(jpgBytes);
      const pdfPage = assembled.addPage([img.width, img.height]);
      pdfPage.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    }
    const pdfBytes = await assembled.save();
    sourceFile = new File([Uint8Array.from(pdfBytes)], 'smart-form-photos.pdf', { type: 'application/pdf' });
    sourceMime = 'application/pdf';
  }

  return {
    sourceFile,
    sourceMime,
    pageCount: pages.length,
    hasAcroform: false,
    acroformFields: [],
    pages,
  };
}

// ─── Coordinate & WinAnsi helpers ────────────────────────────────────

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function normalizedBoxToPdfRect(
  box: NormalizedBox,
  pageWidth: number,
  pageHeight: number,
  override?: SmartFormLayoutOverride,
): { x: number; y: number; width: number; height: number } {
  const nx = clamp01(box.x + (override?.dx ?? 0));
  const ny = clamp01(box.y + (override?.dy ?? 0));
  const nw = clamp01(box.w);
  const nh = clamp01(box.h);

  const width = Math.max(10, nw * pageWidth);
  const height = Math.max(10, nh * pageHeight);
  const x = Math.min(pageWidth - width, nx * pageWidth);
  const y = Math.max(0, pageHeight - ny * pageHeight - height);
  return { x, y, width, height };
}

export function normalizeWinAnsiText(input: string): string {
  const normalized = input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...');
  return Array.from(normalized)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255);
    })
    .join('');
}

export function wrapTextToWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const safe = normalizeWinAnsiText(text);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

export function formatSmartFormAnswer(field: SmartFormField, rawValue: SmartFormAnswerValue | undefined): string {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '';
  if (rawValue === true) return 'Sim';
  if (rawValue === false) return 'Não';
  if (rawValue === 'na') return 'N/A';
  if (Array.isArray(rawValue)) {
    const labels = rawValue.map((item) => field.options?.find((o) => o.value === item)?.label ?? item);
    return labels.join(', ');
  }
  if (field.type === 'single_choice' && typeof rawValue === 'string') {
    return field.options?.find((o) => o.value === rawValue)?.label ?? rawValue;
  }
  return String(rawValue);
}

function drawCheckmark(page: PDFPage, rect: { x: number; y: number; width: number; height: number }) {
  const size = Math.min(rect.width, rect.height, 16);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const x1 = cx - size * 0.32;
  const y1 = cy;
  const x2 = cx - size * 0.06;
  const y2 = cy - size * 0.28;
  const x3 = cx + size * 0.36;
  const y3 = cy + size * 0.3;

  const color = rgb(0.05, 0.12, 0.25);
  const thickness = Math.max(1.5, size * 0.14);
  page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness, color });
  page.drawLine({ start: { x: x2, y: y2 }, end: { x: x3, y: y3 }, thickness, color });
}

function tryFillAcroformField(
  doc: PDFDocument,
  field: SmartFormField,
  rawValue: SmartFormAnswerValue,
): boolean {
  if (!field.acroformFieldName) return false;
  if (rawValue === null || rawValue === undefined || rawValue === '') return false;

  try {
    const form = doc.getForm();
    const pdfField = form.getField(field.acroformFieldName);

    if (pdfField instanceof PDFTextField) {
      pdfField.setText(normalizeWinAnsiText(formatSmartFormAnswer(field, rawValue)));
      return true;
    }
    if (pdfField instanceof PDFCheckBox) {
      const truthy = rawValue === true || rawValue === 'true' || rawValue === 'yes' || rawValue === 'sim';
      if (truthy) pdfField.check();
      else pdfField.uncheck();
      return true;
    }
    if (pdfField instanceof PDFRadioGroup) {
      const options = pdfField.getOptions();
      const strVal = String(rawValue);
      const optMeta = field.options?.find((o) => o.value === strVal);
      const match = [optMeta?.acroformValue, strVal, optMeta?.label].find(
        (candidate) => candidate && options.includes(candidate),
      );
      if (match) {
        pdfField.select(match);
        return true;
      }
      return false;
    }
    if (pdfField instanceof PDFDropdown || pdfField instanceof PDFOptionList) {
      const options = pdfField.getOptions();
      const vals = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
      const matched = vals.filter((v) => options.includes(v));
      if (matched.length > 0) {
        pdfField.select(matched);
        return true;
      }
      return false;
    }
  } catch {
    return false;
  }
  return false;
}

async function drawSignatureImage(
  doc: PDFDocument,
  page: PDFPage,
  dataUrl: string,
  rect: { x: number; y: number; width: number; height: number },
): Promise<boolean> {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) return false;
  try {
    const bin = atob(match[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const png = await doc.embedPng(bytes);
    const scale = Math.min(rect.width / png.width, rect.height / png.height);
    const drawW = png.width * scale;
    const drawH = png.height * scale;
    page.drawImage(png, {
      x: rect.x,
      y: rect.y + (rect.height - drawH) / 2,
      width: drawW,
      height: drawH,
    });
    return true;
  } catch {
    return false;
  }
}

export async function generateFilledPdf({
  sourceBytes,
  sourceMime,
  pageImages,
  schema,
  answers,
  layoutOverrides = {},
  flatten = true,
}: GenerateFilledPdfInput): Promise<GenerateFilledPdfResult> {
  let doc: PDFDocument;

  if (sourceBytes && sourceMime === 'application/pdf') {
    doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  } else if (pageImages && pageImages.length > 0) {
    doc = await PDFDocument.create();
    for (const imgSpec of pageImages) {
      const embedded = imgSpec.mimeType.includes('png')
        ? await doc.embedPng(imgSpec.bytes)
        : await doc.embedJpg(imgSpec.bytes);
      const page = doc.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    }
  } else if (sourceBytes) {
    doc = await PDFDocument.create();
    const embedded = sourceMime.includes('png')
      ? await doc.embedPng(sourceBytes)
      : await doc.embedJpg(sourceBytes);
    const page = doc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
  } else {
    throw new Error('NO_PDF_SOURCE');
  }

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  let acroformFilled = 0;
  let overlayDrawn = 0;
  let skipped = 0;

  for (const section of schema.sections) {
    for (const field of section.fields) {
      const rawValue = answers[field.id];
      if (rawValue === null || rawValue === undefined || rawValue === '') {
        continue;
      }

      if (sourceMime === 'application/pdf' && tryFillAcroformField(doc, field, rawValue)) {
        acroformFilled += 1;
        continue;
      }

      const override = layoutOverrides[field.id];
      const targetPageIndex = (override?.page ?? field.target?.page ?? 1) - 1;
      const page = pages[targetPageIndex];
      if (!page) {
        skipped += 1;
        continue;
      }

      const { width: pageWidth, height: pageHeight } = page.getSize();
      const selectedValues = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
      const matchedOptionBoxes = (field.options ?? []).filter(
        (opt) => opt.box && selectedValues.includes(opt.value),
      );

      if (matchedOptionBoxes.length > 0) {
        for (const opt of matchedOptionBoxes) {
          if (!opt.box) continue;
          const rect = normalizedBoxToPdfRect(opt.box, pageWidth, pageHeight, override);
          drawCheckmark(page, rect);
        }
        overlayDrawn += 1;
        continue;
      }

      if (!field.target?.box) {
        skipped += 1;
        continue;
      }

      const rect = normalizedBoxToPdfRect(field.target.box, pageWidth, pageHeight, override);

      if (field.type === 'signature' && typeof rawValue === 'string' && rawValue.startsWith('data:image/png')) {
        const ok = await drawSignatureImage(doc, page, rawValue, rect);
        if (ok) {
          overlayDrawn += 1;
          continue;
        }
      }

      if (field.type === 'boolean' && rawValue === true && Math.max(rect.width, rect.height) <= 28) {
        drawCheckmark(page, rect);
        overlayDrawn += 1;
        continue;
      }

      const text = formatSmartFormAnswer(field, rawValue);
      if (!text) {
        skipped += 1;
        continue;
      }

      const baseSize = Math.max(8, Math.min(12, rect.height * 0.65)) * (override?.fontScale ?? 1);
      let fontSize = Math.max(7, Math.min(16, baseSize));
      let lines = wrapTextToWidth(text, font, fontSize, rect.width - 4);
      const maxLines = Math.max(1, Math.floor(rect.height / (fontSize * 1.15)));
      if (lines.length > maxLines && fontSize > 8) {
        fontSize = Math.max(7.5, fontSize * 0.8);
        lines = wrapTextToWidth(text, font, fontSize, rect.width - 4);
      }

      const lineHeight = fontSize * 1.18;
      const topY = rect.y + rect.height - fontSize - 1;
      lines.slice(0, Math.max(1, Math.floor(rect.height / lineHeight) + 1)).forEach((line, idx) => {
        const yPos = topY - idx * lineHeight;
        if (yPos >= rect.y - 2) {
          page.drawText(line, {
            x: rect.x + 2,
            y: yPos,
            size: fontSize,
            font,
            color: rgb(0.05, 0.1, 0.2),
          });
        }
      });
      overlayDrawn += 1;
    }
  }

  if (flatten && acroformFilled > 0) {
    try {
      doc.getForm().flatten();
    } catch {
      // Ignore unsupported widget appearances during flatten
    }
  }

  const bytes = await doc.save();
  const safeBytes = Uint8Array.from(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });

  return {
    bytes: safeBytes,
    blob,
    stats: { acroformFilled, overlayDrawn, skipped },
  };
}
