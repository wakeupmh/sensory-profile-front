import { useTranslation } from 'react-i18next';
import MessageCard from '../messages/MessageCard';
import { renderTemplate, type TemplateValues } from '../messages/template';
import { formatDenialDate } from './rightsContent';
import type { InsuranceDenial } from '../../types/rights';

interface ComplaintPanelProps {
  denial: InsuranceDenial;
  childName: string;
}

const line = (label: string, value: string | null | undefined): string | null =>
  value && value.trim() ? `${label} ${value.trim()}` : null;

/**
 * Dois textos prontos a partir da negativa: um para a ouvidoria do plano, outro
 * para a ANS. Ambos editáveis, com copiar, enviar e WhatsApp.
 */
export default function ComplaintPanel({ denial, childName }: ComplaintPanelProps) {
  const { t, i18n } = useTranslation();

  const values: TemplateValues = {
    child: childName.trim() || null,
    insurer: line(t('rights.complaint.insurerLabel'), denial.insurer),
    item: denial.item,
    deniedOn: line(t('rights.complaint.deniedOnLabel'), formatDenialDate(denial.deniedOn, i18n.language)),
    protocol: line(t('rights.complaint.protocolLabel'), denial.protocol),
    reason: line(t('rights.complaint.reasonLabel'), denial.reason),
  };

  const ouvidoria = renderTemplate(t('rights.complaint.ouvidoriaBody'), values);
  const ans = renderTemplate(t('rights.complaint.ansBody'), values);

  return (
    <div className="complaint-panel">
      <p className="rights-card__disclaimer">{t('rights.complaint.intro')}</p>
      <h4 className="rights-card__subtitle">{t('rights.complaint.ouvidoriaTitle')}</h4>
      <MessageCard title={t('rights.complaint.ouvidoriaTitle')} source={ouvidoria} />
      <h4 className="rights-card__subtitle">{t('rights.complaint.ansTitle')}</h4>
      <MessageCard title={t('rights.complaint.ansTitle')} source={ans} />
    </div>
  );
}
