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
  SmartFormPageFailure,
  SmartFormSchema,
  SmartFormSourceOrigin,
} from '../../types/smartForms';

export const SMART_FORM_MAX_BYTES = 25 * 1024 * 1024;
export const SMART_FORM_MAX_PAGES = 15;
export const A4_WIDTH_PT = 595.28;
export const A4_HEIGHT_PT = 841.89;
const RENDER_MAX_WIDTH_PX = 1400;
const JPEG_QUALITY = 0.86;
const MIN_SIGNATURE_HEIGHT_PT = 24;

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
  sourceOrigin: SmartFormSourceOrigin;
  pageCount: number;
  hasAcroform: boolean;
  acroformFields: AcroformFieldDescriptor[];
  pages: RasterizedPage[];
}

export type PdfExportMode = 'auto' | 'safe_packet' | 'overlay';

export type OverlayQualityReason =
  | 'no_answers'
  | 'unrectified_photo'
  | 'failed_pages'
  | 'acroform_duplicates'
  | 'acroform_hallucinated'
  | 'acroform_incomplete'
  | 'left_margin_label_collision'
  | 'overlapping_boxes'
  | 'missing_boxes'
  | 'wide_checkbox_boxes';

export interface OverlayQualityReport {
  passed: boolean;
  recommendedMode: 'overlay' | 'safe_packet';
  reasons: OverlayQualityReason[];
  failedPages: number[];
  unreadPages: number[];
  metrics: {
    answeredCount: number;
    acroformAvailableCount: number;
    acroformValidUniqueCount: number;
    acroformDuplicateCount: number;
    acroformHallucinatedCount: number;
    overlayCandidateCount: number;
    leftMarginRiskCount: number;
    overlappingPairs: number;
    missingBoxCount: number;
    wideCheckboxCount: number;
  };
}

export interface GenerateFilledPdfInput {
  sourceBytes?: Uint8Array | null;
  sourceMime: string;
  /** Original upload medium ('pdf' | 'photo'), even when multi-photo is bundled as PDF. */
  sourceOrigin?: SmartFormSourceOrigin;
  /** Original filename (used to detect legacy bundled multi-photo PDFs). */
  sourceFilename?: string;
  pageImages?: Array<{ bytes: Uint8Array; mimeType: string }>;
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  layoutOverrides?: Record<string, SmartFormLayoutOverride>;
  /**
   * 'auto' (default) and 'safe_packet': keep the original document intact and
   * append a clean A4 Question & Answer sheet.
   * 'overlay': explicit user choice to draw answers over the original pages.
   */
  exportMode?: PdfExportMode;
  /** Document title shown on the clean Q&A sheet. */
  title?: string;
  /** Optional child name shown in the clean Q&A sheet header. */
  childName?: string;
  /** Optional total page count override (when known before loading source). */
  pageCount?: number;
  /** Explicit pages that failed extraction (merged with schema.failedPages). */
  failedPages?: Array<number | SmartFormPageFailure>;
  /**
   * Locks filled AcroForm fields as read-only instead of calling pdf-lib's
   * form.flatten(), which corrupts compressed XRef tables on real forms.
   */
  flatten?: boolean;
}

export interface GenerateFilledPdfResult {
  bytes: Uint8Array;
  blob: Blob;
  effectiveMode: 'overlay' | 'safe_packet';
  quality: OverlayQualityReport;
  stats: {
    acroformFilled: number;
    acroformOverwritesPrevented: number;
    overlayDrawn: number;
    summaryFieldsWritten: number;
    clippedFields: number;
    skipped: number;
    failedPagesCount: number;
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

/**
 * Normalizes an image's pixel dimensions into physical A4 PDF points while
 * preserving aspect ratio (portrait or landscape), preventing microscopic
 * fonts on high-resolution phone photos.
 */
export function fitImageToA4Points(
  imgWidth: number,
  imgHeight: number,
): { width: number; height: number } {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const landscape = safeW > safeH;
  const maxW = landscape ? A4_HEIGHT_PT : A4_WIDTH_PT;
  const maxH = landscape ? A4_WIDTH_PT : A4_HEIGHT_PT;
  const scale = Math.min(maxW / safeW, maxH / safeH);
  return {
    width: Number((safeW * scale).toFixed(2)),
    height: Number((safeH * scale).toFixed(2)),
  };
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
      sourceOrigin: 'pdf',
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
      const dims = fitImageToA4Points(img.width, img.height);
      const pdfPage = assembled.addPage([dims.width, dims.height]);
      pdfPage.drawImage(img, { x: 0, y: 0, width: dims.width, height: dims.height });
    }
    const pdfBytes = await assembled.save();
    sourceFile = new File([Uint8Array.from(pdfBytes)], 'smart-form-photos.pdf', { type: 'application/pdf' });
    sourceMime = 'application/pdf';
  }

  return {
    sourceFile,
    sourceMime,
    sourceOrigin: 'photo',
    pageCount: pages.length,
    hasAcroform: false,
    acroformFields: [],
    pages,
  };
}

// ─── Coordinate, quality gate & WinAnsi helpers ──────────────────────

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

const NON_WINANSI_TRANSLITERATIONS: Record<string, string> = {
  '\u0141': 'L', // Ł
  '\u0142': 'l', // ł
  '\u0110': 'D', // Đ
  '\u0111': 'd', // đ
  '\u00D8': 'O', // Ø
  '\u00F8': 'o', // ø
  '\u0152': 'OE', // Œ
  '\u0153': 'oe', // œ
  '\u00C6': 'AE', // Æ
  '\u00E6': 'ae', // æ
  '\u00DF': 'ss', // ß
  '\u0131': 'i', // ı (dotless i)
  '\u0130': 'I', // İ
  '\u014A': 'N', // Ŋ
  '\u014B': 'n', // ŋ
  '\u00DE': 'TH', // Þ
  '\u00FE': 'th', // þ
};

function isWinAnsiSafeCode(code: number): boolean {
  return code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255);
}

/**
 * Normalizes text for PDF StandardFonts (WinAnsi) while NEVER silently dropping
 * Latin letters like "Ł", "Ć", "Ş", "Ž": native Portuguese diacritics stay
 * verbatim, special Latin letters transliterate cleanly, and other extended
 * Latin letters fall back to their NFD base letter.
 */
export function normalizeWinAnsiText(input: string): string {
  const pre = input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-');

  let out = '';
  for (const ch of pre) {
    const code = ch.charCodeAt(0);
    if (isWinAnsiSafeCode(code)) {
      out += ch;
      continue;
    }
    const mapped = NON_WINANSI_TRANSLITERATIONS[ch];
    if (mapped) {
      out += mapped;
      continue;
    }
    // Strip combining marks via NFD so e.g. "Ć", "Ş", "Ž", "Ń", "Ğ" keep their base letter.
    const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (base && Array.from(base).every((b) => isWinAnsiSafeCode(b.charCodeAt(0)))) {
      out += base;
    }
  }
  return out;
}

function splitOverlongToken(
  token: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  if (maxWidth <= 0 || font.widthOfTextAtSize(token, fontSize) <= maxWidth) {
    return [token];
  }
  const chunks: string[] = [];
  let buf = '';
  for (const ch of token) {
    const next = buf + ch;
    if (buf.length > 0 && font.widthOfTextAtSize(next, fontSize) > maxWidth) {
      chunks.push(buf);
      buf = ch;
    } else {
      buf = next;
    }
  }
  if (buf.length > 0) chunks.push(buf);
  return chunks;
}

export function wrapTextToWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const safe = normalizeWinAnsiText(text);
  const safeMaxWidth = Math.max(12, maxWidth);
  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const rawWords = para.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) {
      lines.push('');
      continue;
    }
    const words = rawWords.flatMap((w) => splitOverlongToken(w, font, fontSize, safeMaxWidth));
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMaxWidth) {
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
  if (rawValue === 'na') return 'Não se aplica';
  if (Array.isArray(rawValue)) {
    const labels = rawValue.map((item) => field.options?.find((o) => o.value === item)?.label ?? item);
    return labels.join(', ');
  }
  if (field.type === 'single_choice' && typeof rawValue === 'string') {
    return field.options?.find((o) => o.value === rawValue)?.label ?? rawValue;
  }
  return String(rawValue);
}

export function extractFailedPageNumbers(
  schema: SmartFormSchema,
  extraFailedPages?: Array<number | SmartFormPageFailure>,
): number[] {
  const nums = new Set<number>();
  for (const item of schema.failedPages ?? []) {
    if (Number.isFinite(item?.page) && item.page >= 1) nums.add(Math.floor(item.page));
  }
  for (const item of extraFailedPages ?? []) {
    const pg = typeof item === 'number' ? item : item?.page;
    if (Number.isFinite(pg) && pg >= 1) nums.add(Math.floor(pg));
  }
  return Array.from(nums).sort((a, b) => a - b);
}

export function findUnreadPages(schema: SmartFormSchema, totalPages: number, failedPages: number[] = []): number[] {
  if (totalPages <= 1) return [];
  const covered = new Set<number>();
  for (const sec of schema.sections) {
    for (const f of sec.fields) {
      const pg = f.target?.page ?? sec.pageStart;
      if (Number.isFinite(pg) && pg && pg >= 1) covered.add(Math.floor(pg));
    }
  }
  const failedSet = new Set(failedPages);
  const unread: number[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (!covered.has(p) && !failedSet.has(p)) unread.push(p);
  }
  return unread;
}

function boxOverlapRatio(a: NormalizedBox, b: NormalizedBox): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const yOverlap = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = xOverlap * yOverlap;
  if (inter <= 0) return 0;
  const minArea = Math.min(Math.max(1e-6, a.w * a.h), Math.max(1e-6, b.w * b.h));
  return inter / minArea;
}

export function evaluateOverlayQuality(params: {
  sourceMime: string;
  sourceOrigin?: SmartFormSourceOrigin;
  sourceFilename?: string;
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  layoutOverrides?: Record<string, SmartFormLayoutOverride>;
  actualAcroformNames?: Set<string>;
  totalPages?: number;
  failedPages?: Array<number | SmartFormPageFailure>;
}): OverlayQualityReport {
  const {
    sourceMime,
    sourceOrigin,
    sourceFilename,
    schema,
    answers,
    layoutOverrides = {},
    actualAcroformNames,
    totalPages = 0,
    failedPages: extraFailed,
  } = params;

  const failedPages = extractFailedPageNumbers(schema, extraFailed);
  const unreadPages = findUnreadPages(schema, totalPages, failedPages);
  const reasons: OverlayQualityReason[] = [];

  const isPdf = sourceMime === 'application/pdf';
  const isPhotoOrigin =
    !isPdf ||
    sourceOrigin === 'photo' ||
    schema.sourceOrigin === 'photo' ||
    sourceFilename === 'smart-form-photos.pdf';
  if (isPhotoOrigin) {
    reasons.push('unrectified_photo');
  }
  if (failedPages.length > 0) {
    reasons.push('failed_pages');
  }

  const knownAcroNames =
    actualAcroformNames ??
    new Set((schema.acroformFields ?? []).map((f) => f.name).filter(Boolean));
  const acroformAvailableCount = knownAcroNames.size;

  const allFields = schema.sections.flatMap((s) => s.fields);
  const answeredFields = allFields.filter((f) => {
    const v = answers[f.id];
    return v !== null && v !== undefined && v !== '';
  });

  if (answeredFields.length === 0) {
    reasons.push('no_answers');
  }

  let acroformValidUniqueCount = 0;
  let acroformDuplicateCount = 0;
  let acroformHallucinatedCount = 0;
  const seenAcroNames = new Set<string>();

  const overlayBoxesByPage = new Map<number, Array<{ field: SmartFormField; box: NormalizedBox }>>();
  let overlayCandidateCount = 0;
  let leftMarginRiskCount = 0;
  let missingBoxCount = 0;
  let wideCheckboxCount = 0;

  for (const field of answeredFields) {
    if (isPdf && field.acroformFieldName) {
      if (knownAcroNames.has(field.acroformFieldName)) {
        if (seenAcroNames.has(field.acroformFieldName)) {
          acroformDuplicateCount += 1;
        } else {
          seenAcroNames.add(field.acroformFieldName);
          acroformValidUniqueCount += 1;
        }
        continue;
      }
      // Hallucinated or typo AcroForm field name
      acroformHallucinatedCount += 1;
    }

    overlayCandidateCount += 1;
    const rawValue = answers[field.id];
    const selectedValues = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
    const matchedOptBoxes = (field.options ?? []).filter(
      (opt) => opt.box && selectedValues.includes(opt.value),
    );

    if (matchedOptBoxes.length > 0) {
      for (const opt of matchedOptBoxes) {
        if (!opt.box) continue;
        if (opt.box.w > opt.box.h * 3) wideCheckboxCount += 1;
      }
      continue;
    }

    if (!field.target?.box) {
      missingBoxCount += 1;
      continue;
    }

    const override = layoutOverrides[field.id];
    const adjBox: NormalizedBox = {
      x: clamp01(field.target.box.x + (override?.dx ?? 0)),
      y: clamp01(field.target.box.y + (override?.dy ?? 0)),
      w: clamp01(field.target.box.w),
      h: clamp01(field.target.box.h),
    };

    const isTextLike =
      field.type === 'text' ||
      field.type === 'textarea' ||
      field.type === 'date' ||
      field.type === 'single_choice' ||
      field.type === 'multi_choice';
    // In real Brazilian forms, boxes starting at the left margin (x <= 0.16)
    // almost always cover the printed label itself unless the user nudged them.
    if (isTextLike && !override && adjBox.x <= 0.16 && adjBox.h < 0.08) {
      leftMarginRiskCount += 1;
    }

    const pg = override?.page ?? field.target.page ?? 1;
    if (!overlayBoxesByPage.has(pg)) overlayBoxesByPage.set(pg, []);
    overlayBoxesByPage.get(pg)!.push({ field, box: adjBox });
  }

  let overlappingPairs = 0;
  for (const entries of overlayBoxesByPage.values()) {
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        if (boxOverlapRatio(entries[i].box, entries[j].box) > 0.15) {
          overlappingPairs += 1;
        }
      }
    }
  }

  if (acroformDuplicateCount > 0) reasons.push('acroform_duplicates');
  if (acroformHallucinatedCount > 0) reasons.push('acroform_hallucinated');
  if (
    isPdf &&
    acroformAvailableCount > 0 &&
    answeredFields.length > 0 &&
    acroformValidUniqueCount / answeredFields.length < 0.8
  ) {
    reasons.push('acroform_incomplete');
  }
  if (overlayCandidateCount > 0 && leftMarginRiskCount / overlayCandidateCount > 0.3) {
    reasons.push('left_margin_label_collision');
  }
  if (overlappingPairs > 0) reasons.push('overlapping_boxes');
  if (missingBoxCount > 0) reasons.push('missing_boxes');
  if (wideCheckboxCount > 0) reasons.push('wide_checkbox_boxes');

  const passed = reasons.length === 0;
  return {
    passed,
    // Safe packet stays the default recommendation until overlay extraction passes end-to-end.
    recommendedMode: 'safe_packet',
    reasons,
    failedPages,
    unreadPages,
    metrics: {
      answeredCount: answeredFields.length,
      acroformAvailableCount,
      acroformValidUniqueCount,
      acroformDuplicateCount,
      acroformHallucinatedCount,
      overlayCandidateCount,
      leftMarginRiskCount,
      overlappingPairs,
      missingBoxCount,
      wideCheckboxCount,
    },
  };
}

// ─── Drawing primitives (fixed Tier 1 + Tier 2) ──────────────────────

function drawCheckmark(page: PDFPage, rect: { x: number; y: number; width: number; height: number }) {
  const size = Math.max(8, Math.min(rect.width, rect.height, 14));
  // If the AI returned a wide box covering the option text (e.g. w=0.32),
  // anchor the checkmark near the left checkbox edge instead of the center.
  const cx =
    rect.width > rect.height * 2
      ? rect.x + Math.min(rect.height * 0.55, 10)
      : rect.x + rect.width / 2;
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
  usedAcroformNames: Set<string>,
): { filled: boolean; duplicatePrevented: boolean } {
  if (!field.acroformFieldName) return { filled: false, duplicatePrevented: false };
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { filled: false, duplicatePrevented: false };
  }
  if (usedAcroformNames.has(field.acroformFieldName)) {
    return { filled: false, duplicatePrevented: true };
  }

  try {
    const form = doc.getForm();
    const pdfField = form.getField(field.acroformFieldName);

    if (pdfField instanceof PDFTextField) {
      pdfField.setText(normalizeWinAnsiText(formatSmartFormAnswer(field, rawValue)));
      usedAcroformNames.add(field.acroformFieldName);
      return { filled: true, duplicatePrevented: false };
    }
    if (pdfField instanceof PDFCheckBox) {
      const truthy = rawValue === true || rawValue === 'true' || rawValue === 'yes' || rawValue === 'sim';
      if (truthy) pdfField.check();
      else pdfField.uncheck();
      usedAcroformNames.add(field.acroformFieldName);
      return { filled: true, duplicatePrevented: false };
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
        usedAcroformNames.add(field.acroformFieldName);
        return { filled: true, duplicatePrevented: false };
      }
      return { filled: false, duplicatePrevented: false };
    }
    if (pdfField instanceof PDFDropdown || pdfField instanceof PDFOptionList) {
      const options = pdfField.getOptions();
      const vals = Array.isArray(rawValue) ? rawValue.map(String) : [String(rawValue)];
      const matched = vals.filter((v) => options.includes(v));
      if (matched.length > 0) {
        pdfField.select(matched);
        usedAcroformNames.add(field.acroformFieldName);
        return { filled: true, duplicatePrevented: false };
      }
      return { filled: false, duplicatePrevented: false };
    }
  } catch {
    return { filled: false, duplicatePrevented: false };
  }
  return { filled: false, duplicatePrevented: false };
}

async function drawSignatureImage(
  doc: PDFDocument,
  page: PDFPage,
  dataUrl: string,
  rect: { x: number; y: number; width: number; height: number },
  pageHeight: number,
): Promise<boolean> {
  const match = /^data:image\/png;base64,(.+)$/.exec(dataUrl);
  if (!match) return false;
  try {
    const bin = atob(match[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const png = await doc.embedPng(bytes);

    // Ensure signatures are never squashed below readable height.
    const usableH = Math.max(rect.height, MIN_SIGNATURE_HEIGHT_PT);
    const centerY = rect.y + rect.height / 2;
    const adjustedY = Math.max(4, Math.min(pageHeight - usableH - 4, centerY - usableH / 2));

    const scale = Math.min(rect.width / png.width, usableH / png.height);
    const drawW = png.width * scale;
    const drawH = png.height * scale;
    page.drawImage(png, {
      x: rect.x + (rect.width - drawW) / 2,
      y: adjustedY + (usableH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
    return true;
  } catch {
    return false;
  }
}

// ─── Clean A4 Q&A Summary Sheet (safe_packet mode) ───────────────────

function audienceTag(audience: SmartFormField['audience']): string {
  if (audience === 'professional') return ' [Profissional]';
  if (audience === 'office') return ' [Uso interno]';
  return '';
}

async function appendCleanSummaryPages(params: {
  doc: PDFDocument;
  font: PDFFont;
  fontBold: PDFFont;
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  title: string;
  childName?: string;
  failedPages: number[];
  unreadPages: number[];
  originalPageCount: number;
}): Promise<number> {
  const {
    doc,
    font,
    fontBold,
    schema,
    answers,
    title,
    childName,
    failedPages,
    unreadPages,
    originalPageCount,
  } = params;

  const marginX = 44;
  const marginTop = 48;
  const marginBottom = 46;
  const contentW = A4_WIDTH_PT - marginX * 2;
  const ink = rgb(0.08, 0.1, 0.16);
  const muted = rgb(0.36, 0.39, 0.45);
  const accent = rgb(0.05, 0.38, 0.46);
  const ruleColor = rgb(0.84, 0.86, 0.9);
  const cardBg = rgb(0.985, 0.988, 0.992);
  const warnBg = rgb(1, 0.95, 0.91);
  const warnBorder = rgb(0.76, 0.33, 0.08);
  const warnInk = rgb(0.55, 0.2, 0.03);
  const infoBg = rgb(0.94, 0.97, 0.99);
  const infoBorder = rgb(0.18, 0.46, 0.62);
  const infoInk = rgb(0.11, 0.3, 0.44);

  const summaryPages: PDFPage[] = [];
  let page!: PDFPage;
  let y = 0;

  const startNewPage = (isFirst: boolean) => {
    page = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
    summaryPages.push(page);
    y = A4_HEIGHT_PT - marginTop;

    if (isFirst) {
      const heading = normalizeWinAnsiText(title || schema.formTitle || 'Formulário preenchido');
      const headingLines = wrapTextToWidth(heading, fontBold, 15, contentW);
      for (const line of headingLines) {
        page.drawText(line, { x: marginX, y: y - 14, size: 15, font: fontBold, color: ink });
        y -= 19;
      }

      const dateStr = new Date().toLocaleDateString('pt-BR');
      const subtitleParts = [
        'Folha de Perguntas e Respostas (anexa ao formulário original intacto)',
        childName ? `Criança: ${childName}` : null,
        `Data: ${dateStr}`,
      ].filter(Boolean);
      const subText = normalizeWinAnsiText(subtitleParts.join('  |  '));
      const subLines = wrapTextToWidth(subText, font, 9, contentW);
      for (const line of subLines) {
        page.drawText(line, { x: marginX, y: y - 10, size: 9, font, color: muted });
        y -= 13;
      }

      y -= 4;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: marginX + contentW, y },
        thickness: 1.2,
        color: accent,
      });
      y -= 14;
    } else {
      const running = normalizeWinAnsiText(`${title || schema.formTitle || 'Formulário'} — Folha de Respostas (continuação)`);
      page.drawText(running.slice(0, 95), { x: marginX, y: y - 10, size: 8.5, font: fontBold, color: muted });
      y -= 18;
      page.drawLine({
        start: { x: marginX, y },
        end: { x: marginX + contentW, y },
        thickness: 0.6,
        color: ruleColor,
      });
      y -= 14;
    }
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < marginBottom) {
      startNewPage(false);
    }
  };

  const drawCallout = (
    headingText: string,
    bodyText: string,
    bg: ReturnType<typeof rgb>,
    border: ReturnType<typeof rgb>,
    textColor: ReturnType<typeof rgb>,
  ) => {
    const hLines = wrapTextToWidth(headingText, fontBold, 9.5, contentW - 20);
    const bLines = wrapTextToWidth(bodyText, font, 9, contentW - 20);
    const boxH = 14 + hLines.length * 13 + bLines.length * 12.5;
    ensureSpace(boxH + 10);

    page.drawRectangle({
      x: marginX,
      y: y - boxH,
      width: contentW,
      height: boxH,
      color: bg,
      borderColor: border,
      borderWidth: 1,
    });
    let cy = y - 14;
    for (const line of hLines) {
      page.drawText(line, { x: marginX + 10, y: cy, size: 9.5, font: fontBold, color: textColor });
      cy -= 13;
    }
    for (const line of bLines) {
      page.drawText(line, { x: marginX + 10, y: cy, size: 9, font, color: textColor });
      cy -= 12.5;
    }
    y -= boxH + 12;
  };

  startNewPage(true);

  if (failedPages.length > 0) {
    const list = failedPages.join(', ');
    drawCallout(
      failedPages.length === 1
        ? `ATENÇÃO: A página ${list} do original não pôde ser lida automaticamente.`
        : `ATENÇÃO: As páginas ${list} do original não puderam ser lidas automaticamente.`,
      'Revise as páginas correspondentes do formulário original anexado acima e preencha à mão qualquer campo faltante antes de entregar.',
      warnBg,
      warnBorder,
      warnInk,
    );
  }

  if (unreadPages.length > 0) {
    const list = unreadPages.join(', ');
    drawCallout(
      unreadPages.length === 1
        ? `Aviso de conferência: nenhum campo foi extraído na página ${list}.`
        : `Aviso de conferência: nenhum campo foi extraído nas páginas ${list}.`,
      'Se essa(s) página(s) não forem apenas instruções, confira o original acima e complete manualmente se necessário.',
      infoBg,
      infoBorder,
      infoInk,
    );
  }

  let fieldsWritten = 0;
  let totalFields = 0;

  for (const section of schema.sections) {
    totalFields += section.fields.length;
    const answeredInSection = section.fields.filter((f) => {
      const v = answers[f.id];
      return v !== null && v !== undefined && v !== '';
    });
    if (answeredInSection.length === 0) continue;

    // Section heading
    const secTitle = normalizeWinAnsiText(section.title || 'Seção');
    const secLines = wrapTextToWidth(secTitle, fontBold, 11.5, contentW);
    ensureSpace(secLines.length * 15 + 48);
    for (const line of secLines) {
      page.drawText(line, { x: marginX, y: y - 12, size: 11.5, font: fontBold, color: accent });
      y -= 15;
    }
    page.drawLine({
      start: { x: marginX, y: y + 2 },
      end: { x: marginX + contentW, y: y + 2 },
      thickness: 0.7,
      color: ruleColor,
    });
    y -= 10;

    for (const field of answeredInSection) {
      const rawValue = answers[field.id];
      const printedLabel = normalizeWinAnsiText(
        `${field.originalLabel || field.label}${audienceTag(field.audience)}`,
      );
      const isSig =
        field.type === 'signature' &&
        typeof rawValue === 'string' &&
        rawValue.startsWith('data:image/png;base64,');

      const labelLines = wrapTextToWidth(printedLabel, fontBold, 9.5, contentW - 16);
      const labelLineH = 12.5;
      const answerLineH = 14;
      const cardPadTop = 10;
      const cardPadBottom = 6;
      const labelGap = 2;

      if (isSig) {
        const sigHeight = 44;
        const blockH = cardPadTop + labelLines.length * labelLineH + sigHeight + cardPadBottom;
        ensureSpace(blockH + 8);
        page.drawRectangle({
          x: marginX,
          y: y - blockH,
          width: contentW,
          height: blockH,
          color: cardBg,
          borderColor: ruleColor,
          borderWidth: 0.5,
        });
        let cy = y - 13;
        for (const line of labelLines) {
          page.drawText(line, { x: marginX + 8, y: cy, size: 9.5, font: fontBold, color: muted });
          cy -= labelLineH;
        }
        await drawSignatureImage(
          doc,
          page,
          String(rawValue),
          { x: marginX + 8, y: cy - sigHeight + 6, width: 180, height: sigHeight },
          A4_HEIGHT_PT,
        );
        y -= blockH + 6;
        fieldsWritten += 1;
        continue;
      }

      const answerText = formatSmartFormAnswer(field, rawValue);
      const answerLines = wrapTextToWidth(answerText || '-', font, 10.5, contentW - 16);
      const shortLabelForCont =
        printedLabel.length > 90 ? `${printedLabel.slice(0, 87).trim()}...` : printedLabel;
      const contLabelLines = wrapTextToWidth(
        `${shortLabelForCont} (continuação)`,
        fontBold,
        9.5,
        contentW - 16,
      );

      // Stream both label lines (even labels taller than one page) and answer
      // lines cleanly across A4 pages so nothing is ever clipped below marginBottom.
      const totalSingleBlockH =
        cardPadTop +
        labelLines.length * labelLineH +
        labelGap +
        answerLines.length * answerLineH +
        cardPadBottom;

      if (totalSingleBlockH <= A4_HEIGHT_PT - marginTop - marginBottom - 36) {
        if (y - totalSingleBlockH < marginBottom) {
          startNewPage(false);
        }
        page.drawRectangle({
          x: marginX,
          y: y - totalSingleBlockH,
          width: contentW,
          height: totalSingleBlockH,
          color: cardBg,
          borderColor: ruleColor,
          borderWidth: 0.5,
        });
        let cy = y - 13;
        for (const line of labelLines) {
          page.drawText(line, { x: marginX + 8, y: cy, size: 9.5, font: fontBold, color: muted });
          cy -= labelLineH;
        }
        cy -= labelGap;
        for (const line of answerLines) {
          page.drawText(line, { x: marginX + 8, y: cy, size: 10.5, font, color: ink });
          cy -= answerLineH;
        }
        y -= totalSingleBlockH + 6;
      } else {
        // 1. Stream label lines across pages if the prompt itself is very long.
        let lblIdx = 0;
        while (lblIdx < labelLines.length) {
          const minLblH = cardPadTop + labelLineH + cardPadBottom;
          if (y - minLblH < marginBottom) startNewPage(false);

          const avail = y - marginBottom - cardPadTop - cardPadBottom;
          const maxLblOnPage = Math.max(1, Math.floor(avail / labelLineH));
          const lblSlice = labelLines.slice(lblIdx, lblIdx + maxLblOnPage);
          const isLastLabelChunk = lblIdx + lblSlice.length >= labelLines.length;

          if (isLastLabelChunk) {
            // Try to start the first answer lines right inside the final label card.
            const usedByLbl = cardPadTop + lblSlice.length * labelLineH + labelGap;
            const availAns = y - marginBottom - usedByLbl - cardPadBottom;
            if (availAns >= answerLineH) {
              const firstAnsCount = Math.max(1, Math.floor(availAns / answerLineH));
              const ansSlice = answerLines.slice(0, firstAnsCount);
              const chunkH = usedByLbl + ansSlice.length * answerLineH + cardPadBottom;
              page.drawRectangle({
                x: marginX,
                y: y - chunkH,
                width: contentW,
                height: chunkH,
                color: cardBg,
                borderColor: ruleColor,
                borderWidth: 0.5,
              });
              let cy = y - 13;
              for (const line of lblSlice) {
                page.drawText(line, { x: marginX + 8, y: cy, size: 9.5, font: fontBold, color: muted });
                cy -= labelLineH;
              }
              cy -= labelGap;
              for (const line of ansSlice) {
                page.drawText(line, { x: marginX + 8, y: cy, size: 10.5, font, color: ink });
                cy -= answerLineH;
              }
              y -= chunkH + 6;
              lblIdx = labelLines.length;

              // Stream remaining answer lines across subsequent pages.
              let ansIdx = ansSlice.length;
              while (ansIdx < answerLines.length) {
                const headerH = cardPadTop + contLabelLines.length * labelLineH + labelGap;
                if (y - (headerH + answerLineH + cardPadBottom) < marginBottom) startNewPage(false);
                const availMore = y - marginBottom - headerH - cardPadBottom;
                const maxAns = Math.max(1, Math.floor(availMore / answerLineH));
                const moreSlice = answerLines.slice(ansIdx, ansIdx + maxAns);
                const moreH = headerH + moreSlice.length * answerLineH + cardPadBottom;
                page.drawRectangle({
                  x: marginX,
                  y: y - moreH,
                  width: contentW,
                  height: moreH,
                  color: cardBg,
                  borderColor: ruleColor,
                  borderWidth: 0.5,
                });
                let my = y - 13;
                for (const line of contLabelLines) {
                  page.drawText(line, { x: marginX + 8, y: my, size: 9.5, font: fontBold, color: muted });
                  my -= labelLineH;
                }
                my -= labelGap;
                for (const line of moreSlice) {
                  page.drawText(line, { x: marginX + 8, y: my, size: 10.5, font, color: ink });
                  my -= answerLineH;
                }
                y -= moreH + 6;
                ansIdx += moreSlice.length;
              }
              break;
            }
          }

          const lblChunkH = cardPadTop + lblSlice.length * labelLineH + cardPadBottom;
          page.drawRectangle({
            x: marginX,
            y: y - lblChunkH,
            width: contentW,
            height: lblChunkH,
            color: cardBg,
            borderColor: ruleColor,
            borderWidth: 0.5,
          });
          let ly = y - 13;
          for (const line of lblSlice) {
            page.drawText(line, { x: marginX + 8, y: ly, size: 9.5, font: fontBold, color: muted });
            ly -= labelLineH;
          }
          y -= lblChunkH + 6;
          lblIdx += lblSlice.length;

          if (isLastLabelChunk) {
            // Answer didn't fit on the same page as the last label chunk; start streaming answers cleanly.
            let ansIdx = 0;
            while (ansIdx < answerLines.length) {
              const headerH = cardPadTop + contLabelLines.length * labelLineH + labelGap;
              if (y - (headerH + answerLineH + cardPadBottom) < marginBottom) startNewPage(false);
              const availMore = y - marginBottom - headerH - cardPadBottom;
              const maxAns = Math.max(1, Math.floor(availMore / answerLineH));
              const moreSlice = answerLines.slice(ansIdx, ansIdx + maxAns);
              const moreH = headerH + moreSlice.length * answerLineH + cardPadBottom;
              page.drawRectangle({
                x: marginX,
                y: y - moreH,
                width: contentW,
                height: moreH,
                color: cardBg,
                borderColor: ruleColor,
                borderWidth: 0.5,
              });
              let my = y - 13;
              for (const line of contLabelLines) {
                page.drawText(line, { x: marginX + 8, y: my, size: 9.5, font: fontBold, color: muted });
                my -= labelLineH;
              }
              my -= labelGap;
              for (const line of moreSlice) {
                page.drawText(line, { x: marginX + 8, y: my, size: 10.5, font, color: ink });
                my -= answerLineH;
              }
              y -= moreH + 6;
              ansIdx += moreSlice.length;
            }
          }
        }
      }

      fieldsWritten += 1;
    }

    y -= 6;
  }

  if (fieldsWritten === 0) {
    ensureSpace(32);
    page.drawText(
      normalizeWinAnsiText('Nenhuma resposta preenchida até o momento.'),
      { x: marginX, y: y - 14, size: 10.5, font, color: muted },
    );
    y -= 28;
  }

  // Footnote with coverage counts
  ensureSpace(22);
  const footSummary = normalizeWinAnsiText(
    `Resumo: ${fieldsWritten} resposta(s) registrada(s) de ${totalFields} campo(s) extraído(s) · Formulário original anexado nas ${originalPageCount} primeira(s) página(s).`,
  );
  for (const line of wrapTextToWidth(footSummary, font, 8.5, contentW)) {
    page.drawText(line, { x: marginX, y: y - 10, size: 8.5, font, color: muted });
    y -= 12;
  }

  // Page footers on all appended summary sheets
  const totalSummary = summaryPages.length;
  summaryPages.forEach((sp, idx) => {
    const footer = normalizeWinAnsiText(
      `Vela · Folha de Respostas ${idx + 1} de ${totalSummary}`,
    );
    sp.drawText(footer, { x: marginX, y: 22, size: 8, font, color: muted });
  });

  return fieldsWritten;
}

// ─── Main entry point ────────────────────────────────────────────────

export async function generateFilledPdf({
  sourceBytes,
  sourceMime,
  sourceOrigin,
  sourceFilename,
  pageImages,
  schema,
  answers,
  layoutOverrides = {},
  exportMode = 'auto',
  title,
  childName,
  pageCount,
  failedPages: extraFailedPages,
  flatten = true,
}: GenerateFilledPdfInput): Promise<GenerateFilledPdfResult> {
  let doc: PDFDocument;
  let actualAcroformNames = new Set<string>();

  if (sourceBytes && sourceMime === 'application/pdf') {
    doc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
    try {
      actualAcroformNames = new Set(doc.getForm().getFields().map((f) => f.getName()));
    } catch {
      actualAcroformNames = new Set();
    }
  } else if (pageImages && pageImages.length > 0) {
    doc = await PDFDocument.create();
    for (const imgSpec of pageImages) {
      const embedded = imgSpec.mimeType.includes('png')
        ? await doc.embedPng(imgSpec.bytes)
        : await doc.embedJpg(imgSpec.bytes);
      const dims = fitImageToA4Points(embedded.width, embedded.height);
      const page = doc.addPage([dims.width, dims.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: dims.width, height: dims.height });
    }
  } else if (sourceBytes) {
    doc = await PDFDocument.create();
    const embedded = sourceMime.includes('png')
      ? await doc.embedPng(sourceBytes)
      : await doc.embedJpg(sourceBytes);
    const dims = fitImageToA4Points(embedded.width, embedded.height);
    const page = doc.addPage([dims.width, dims.height]);
    page.drawImage(embedded, { x: 0, y: 0, width: dims.width, height: dims.height });
  } else {
    throw new Error('NO_PDF_SOURCE');
  }

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const originalPages = doc.getPages();
  const resolvedPageCount = pageCount ?? originalPages.length;

  const quality = evaluateOverlayQuality({
    sourceMime,
    sourceOrigin,
    sourceFilename,
    schema,
    answers,
    layoutOverrides,
    actualAcroformNames,
    totalPages: resolvedPageCount,
    failedPages: extraFailedPages,
  });

  // Safe packet is always the default in 'auto' mode; overlay is opt-in only.
  const effectiveMode: 'overlay' | 'safe_packet' =
    exportMode === 'overlay' ? 'overlay' : 'safe_packet';

  let acroformFilled = 0;
  let acroformOverwritesPrevented = 0;
  let overlayDrawn = 0;
  let summaryFieldsWritten = 0;
  let clippedFields = 0;
  let skipped = 0;

  if (effectiveMode === 'safe_packet') {
    // Keep original document 100% intact and append clean A4 Q&A sheets.
    summaryFieldsWritten = await appendCleanSummaryPages({
      doc,
      font,
      fontBold,
      schema,
      answers,
      title: title || schema.formTitle || 'Formulário preenchido',
      childName,
      failedPages: quality.failedPages,
      unreadPages: quality.unreadPages,
      originalPageCount: originalPages.length,
    });
  } else {
    const usedAcroformNames = new Set<string>();

    for (const section of schema.sections) {
      for (const field of section.fields) {
        const rawValue = answers[field.id];
        if (rawValue === null || rawValue === undefined || rawValue === '') {
          continue;
        }

        if (sourceMime === 'application/pdf' && field.acroformFieldName) {
          const acroRes = tryFillAcroformField(doc, field, rawValue, usedAcroformNames);
          if (acroRes.filled) {
            acroformFilled += 1;
            continue;
          }
          if (acroRes.duplicatePrevented) {
            acroformOverwritesPrevented += 1;
            continue;
          }
        }

        const override = layoutOverrides[field.id];
        const targetPageIndex = (override?.page ?? field.target?.page ?? 1) - 1;
        const page = originalPages[targetPageIndex];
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
          const ok = await drawSignatureImage(doc, page, rawValue, rect, pageHeight);
          if (ok) {
            overlayDrawn += 1;
            continue;
          }
        }

        if (field.type === 'boolean') {
          const isSmallBox = Math.max(rect.width, rect.height) <= 32;
          if (rawValue === true) {
            drawCheckmark(page, rect);
            overlayDrawn += 1;
            continue;
          }
          if (rawValue === false && isSmallBox) {
            // Never stamp "Não" over an empty checkbox square.
            overlayDrawn += 1;
            continue;
          }
        }

        const text = formatSmartFormAnswer(field, rawValue);
        if (!text) {
          skipped += 1;
          continue;
        }

        const baseSize = Math.max(8, Math.min(11.5, rect.height * 0.65)) * (override?.fontScale ?? 1);
        let fontSize = Math.max(6.5, Math.min(16, baseSize));
        let lines = wrapTextToWidth(text, font, fontSize, rect.width - 4);
        while (fontSize > 6.5 && lines.length * (fontSize * 1.16) > rect.height + 2) {
          fontSize = Math.max(6.5, Number((fontSize - 0.5).toFixed(1)));
          lines = wrapTextToWidth(text, font, fontSize, rect.width - 4);
        }

        const lineHeight = fontSize * 1.16;
        const maxVisibleLines = Math.max(1, Math.floor((rect.height + 2) / lineHeight));
        if (lines.length > maxVisibleLines) {
          clippedFields += 1;
        }

        const topY = rect.y + rect.height - fontSize - 1;
        lines.slice(0, maxVisibleLines).forEach((line, idx) => {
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

    // Lock filled AcroForm fields cleanly without calling doc.getForm().flatten(),
    // which corrupts XRef tables on real insurer PDFs (e.g. Poppler Invalid XRef).
    if (acroformFilled > 0) {
      try {
        const form = doc.getForm();
        form.updateFieldAppearances(font);
        if (flatten) {
          for (const name of usedAcroformNames) {
            try {
              form.getField(name).enableReadOnly();
            } catch {
              // Ignore widgets that do not support read-only flag
            }
          }
        }
      } catch {
        // Ignore unsupported widget appearances
      }
    }

    // Even in manual overlay mode, if pages failed extraction, append a clear
    // warning notice so no blank page is ever handed off silently.
    if (quality.failedPages.length > 0) {
      const warnPage = doc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT]);
      const list = quality.failedPages.join(', ');
      const titleLine = normalizeWinAnsiText(
        quality.failedPages.length === 1
          ? `ATENÇÃO: A página ${list} não pôde ser lida automaticamente.`
          : `ATENÇÃO: As páginas ${list} não puderam ser lidas automaticamente.`,
      );
      const bodyLine = normalizeWinAnsiText(
        'Revise o formulário original e preencha manualmente qualquer campo faltante nessas páginas antes de entregar.',
      );
      warnPage.drawText(titleLine, { x: 48, y: A4_HEIGHT_PT - 72, size: 13, font: fontBold, color: rgb(0.55, 0.2, 0.03) });
      let wy = A4_HEIGHT_PT - 98;
      for (const l of wrapTextToWidth(bodyLine, font, 10.5, A4_WIDTH_PT - 96)) {
        warnPage.drawText(l, { x: 48, y: wy, size: 10.5, font, color: rgb(0.12, 0.14, 0.2) });
        wy -= 15;
      }
    }
  }

  const bytes = await doc.save();
  const safeBytes = Uint8Array.from(bytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });

  return {
    bytes: safeBytes,
    blob,
    effectiveMode,
    quality,
    stats: {
      acroformFilled,
      acroformOverwritesPrevented,
      overlayDrawn,
      summaryFieldsWritten,
      clippedFields,
      skipped,
      failedPagesCount: quality.failedPages.length,
    },
  };
}
