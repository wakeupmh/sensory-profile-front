import { useTranslation } from 'react-i18next';
import { VelaMark } from './VelaMark';

interface PrintBrandHeaderProps {
  /** Título do documento (ex.: "Relatório consolidado"). */
  title: string;
  childName?: string;
  /** Período já formatado (ex.: "01/11/2026 – 30/11/2026"). */
  period?: string;
  /** Data de geração; padrão = agora. */
  generatedAt?: Date;
}

/** Texto de rodapé das margens da página: só data. Escapado como string CSS. */
export function buildPrintFooterCss(generatedLabel: string, pageLabel: string, ofLabel: string): string {
  const q = (s: string) => JSON.stringify(s.replace(/[\r\n]+/g, ' '));
  return `@media print {
  @page {
    @bottom-left { content: ${q(generatedLabel)}; font: 9pt sans-serif; color: #525268; }
    @bottom-right { content: ${q(pageLabel + ' ')} counter(page) ${q(' ' + ofLabel + ' ')} counter(pages); font: 9pt sans-serif; color: #525268; }
  }
}`;
}

/**
 * Cabeçalho com a marca Vela que só aparece na impressão / PDF.
 * Fundo branco, tinta escura: amigável a impressoras. O rodapé (data de
 * geração + página X de Y) vai nas margens da página via @page.
 */
export default function PrintBrandHeader({ title, childName, period, generatedAt }: PrintBrandHeaderProps) {
  const { t, i18n } = useTranslation();
  const generated = (generatedAt ?? new Date()).toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' });
  const generatedLabel = t('printBrand.generated', { date: generated });
  return (
    <div className="vela-print-header" data-testid="print-brand-header">
      <style>{buildPrintFooterCss(`Vela · ${generatedLabel}`, t('printBrand.page'), t('printBrand.of'))}</style>
      <div className="vela-print-header__brand">
        <VelaMark size={28} />
        <span className="vela-print-header__name">Vela</span>
      </div>
      <div className="vela-print-header__meta">
        <strong>{title}</strong>
        {childName && <span>{t('printBrand.child', { name: childName })}</span>}
        {period && <span>{t('printBrand.period', { period })}</span>}
        <span>{generatedLabel}</span>
      </div>
    </div>
  );
}
