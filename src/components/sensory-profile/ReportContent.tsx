import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { parseLocalDate } from '../../utils/date';
import { FormData, SensoryItem } from "./types";
import AssessmentVisualSummary from "./AssessmentVisualSummary";
import { getContrastInk } from "./contrast";
import { getInstrument } from "../../instruments";
import type { ClassificationBand, InstrumentSection } from "../../instruments/types";

interface ReportContentProps {
  formData: FormData;
}

const ReportContent: React.FC<ReportContentProps> = ({ formData }) => {
  const { t, i18n } = useTranslation();
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(i18n.language || 'pt-BR'), [i18n.language]);
  const instrument = getInstrument(formData.instrumentId);

  const sections: InstrumentSection[] = instrument.sections;

  const maxScorePerItem = Math.max(0, ...(instrument.scale?.options ?? []).map((o) => o.numeric));

  const hasBands =
    instrument.defaultBands.length > 0 || sections.some((s) => (s.bands?.length ?? 0) > 0);

  const responseValueMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const opt of instrument.scale?.options ?? []) {
      map[opt.value] = opt.numeric;
    }
    return map;
  }, [instrument]);

  const scaleOptions = useMemo(
    () => (instrument.scale?.options ?? []).map((o) => ({ value: o.value, label: o.label })),
    [instrument],
  );

  const scoreData = useMemo(() => {
    const calculateSectionScore = (items: SensoryItem[]): number => {
      if (!items || items.length === 0) return 0;
      return items.reduce((total, item) => {
        const score = item.response ? responseValueMap[item.response] || 0 : 0;
        return total + score;
      }, 0);
    };

    const classifyScore = (score: number, section: InstrumentSection): { label: string; color: string } => {
      const bands: ClassificationBand[] = section.bands ?? instrument.defaultBands;
      if (!bands || bands.length === 0) return { label: t('assessmentReport.insufficientData'), color: "#888" };

      const maxPerItem = maxScorePerItem;
      const maxPossible = section.items.length * maxPerItem;
      for (const band of bands) {
        if (band.maxScoreAbs !== undefined && score <= band.maxScoreAbs) return { label: band.label, color: band.color };
        if (band.maxScorePct !== undefined) {
          const pct = maxPossible > 0 ? score / maxPossible : 0;
          if (pct <= band.maxScorePct) return { label: band.label, color: band.color };
        }
      }
      const last = bands[bands.length - 1];
      return { label: last.label, color: last.color };
    };

    return sections.map((section) => {
      const sectionData = formData.sections?.[section.key] || { items: [] };
      const items = sectionData.items || [];

      const score = sectionData.rawScore !== undefined && sectionData.rawScore !== null
        ? sectionData.rawScore
        : calculateSectionScore(items);

      const { label, color } = classifyScore(score, section);

      return {
        sectionKey: section.key,
        section: section.title,
        score,
        maxScore: (items.length > 0 ? items.length : section.items.length) * maxScorePerItem,
        classification: label,
        color,
      };
    });
  }, [instrument, sections, formData.sections, responseValueMap, maxScorePerItem, t]);

  const reportStyle = {
    fontFamily: "Arial, sans-serif",
    maxWidth: "100%",
    margin: "0 auto",
    padding: "20px",
    lineHeight: "1.5",
    color: "#333",
    backgroundColor: "#ffffff",
    boxSizing: "border-box" as const,
  };

  const sectionStyle = {
    marginBottom: "20px",
    padding: "15px 20px",
    border: "1px solid #ddd",
    borderRadius: "4px",
    backgroundColor: "#fff",
    pageBreakInside: "avoid" as const,
  };

  const sectionContentStyle = {
    pageBreakInside: "avoid" as const,
  };

  const headerStyle = {
    textAlign: "center" as const,
    marginBottom: "20px",
    paddingBottom: "10px",
    borderBottom: "1px solid #6a994e",
  };

  const subHeaderStyle = {
    fontSize: "18px",
    fontWeight: "bold" as const,
    marginBottom: "15px",
    color: "#333",
    borderBottom: "1px solid #eee",
    paddingBottom: "8px",
  };

  // Rótulo em cima do valor: lado a lado, com largura fixa, não cabia no celular.
  const fieldLabelStyle = {
    fontWeight: "bold" as const,
    display: "block",
  };

  // No celular a tabela rola dentro da própria caixa, em vez de alargar a página.
  const tableScrollStyle = { overflowX: "auto" as const, maxWidth: "100%" };

  const tableStyle = {
    width: "100%",
    borderCollapse: "collapse" as const,
    marginTop: "10px",
  };

  const tableCellStyle = {
    border: "1px solid #ddd",
    padding: "8px 12px",
    textAlign: "left" as const,
  };

  const tableHeaderStyle = {
    ...tableCellStyle,
    backgroundColor: "#f5f5f5",
    fontWeight: "bold" as const,
  };

  return (
    <div className="paper-surface" style={reportStyle}>
      <div style={headerStyle}>
        <h1 style={{ fontSize: "24px", margin: "0 0 5px 0" }}>{instrument.name}</h1>
        <h2 style={{ fontSize: "18px", fontWeight: "normal", margin: "0" }}>{t('assessmentReport.title')}</h2>
        {instrument.citation && (
          <p style={{ fontSize: "12px", color: "#666", marginTop: "6px", fontStyle: "italic" }}>
            {t('assessmentReport.source')} {instrument.citation}
          </p>
        )}
      </div>

      <div style={{ borderTop: "1px solid #6a994e", marginBottom: "20px" }}></div>

      {instrument.disclaimer && (
        <div style={{
          backgroundColor: "#fff8e1",
          border: "1px solid #f4c430",
          borderRadius: "4px",
          padding: "10px 14px",
          marginBottom: "20px",
          fontSize: "13px",
          fontStyle: "italic",
        }}>
          {instrument.disclaimer}
        </div>
      )}

      <div style={sectionStyle} className="avoid-break first-section">
        <h3 style={subHeaderStyle}>{t('assessmentForm.fields.childData')}</h3>
        <div style={sectionContentStyle}>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap" as const, gap: "10px", marginBottom: "8px" }}>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.name')}</span> {formData.child.name || t('assessmentReport.notInformedM')}
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentForm.fields.age')}</span> {t('assessmentReport.years', { count: formData.child.age || 0 })}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap" as const, gap: "10px", marginBottom: "8px" }}>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentForm.fields.birthDate')}</span> {
                formData.child.birthDate
                  ? dateFmt.format(parseLocalDate(formData.child.birthDate))
                  : t('assessmentReport.notInformedF')
              }
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentForm.fields.gender')}</span> {
                formData.child.gender === 'male' ? t('assessmentForm.fields.male')
                  : formData.child.gender === 'female' ? t('assessmentForm.fields.female')
                    : formData.child.gender === 'other' ? t('assessmentForm.fields.other')
                      : formData.child.gender || t('assessmentReport.notInformedM')
              }
            </div>
          </div>
          {formData.child.otherInfo && (
            <div style={{ marginTop: "5px" }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.additionalInfo')}</span> {formData.child.otherInfo}
            </div>
          )}
        </div>
      </div>

      <div style={sectionStyle} className="avoid-break">
        <h3 style={subHeaderStyle}>{t('assessmentForm.fields.examinerData')}</h3>
        <div style={sectionContentStyle}>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap" as const, gap: "10px", marginBottom: "8px" }}>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.name')}</span> {formData.examiner.name || t('assessmentReport.notInformedM')}
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.profession')}</span> {formData.examiner.profession || t('assessmentReport.notInformedF')}
            </div>
          </div>
          <div>
            <span style={fieldLabelStyle}>{t('assessmentForm.fields.contact')}</span> {formData.examiner.contact || t('assessmentReport.notInformedM')}
          </div>
        </div>
      </div>

      <div style={sectionStyle} className="avoid-break">
        <h3 style={subHeaderStyle}>{t('assessmentForm.fields.caregiverData')}</h3>
        <div style={sectionContentStyle}>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap" as const, gap: "10px", marginBottom: "8px" }}>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.name')}</span> {formData.caregiver.name || t('assessmentReport.notInformedM')}
            </div>
            <div style={{ flex: "1 1 140px", minWidth: 0 }}>
              <span style={fieldLabelStyle}>{t('assessmentReport.relationship')}</span> {
                ['father', 'mother', 'grandparent', 'other_relative', 'sibling', 'other'].includes(formData.caregiver.relationship)
                  ? t(`assessmentReport.relations.${formData.caregiver.relationship}`)
                  : formData.caregiver.relationship || t('assessmentReport.notInformedF')
              }
            </div>
          </div>
          <div>
            <span style={fieldLabelStyle}>{t('assessmentForm.fields.contact')}</span> {formData.caregiver.contact || t('assessmentReport.notInformedM')}
          </div>
        </div>
      </div>

      <div className="page-break"></div>

      {hasBands && <AssessmentVisualSummary scoreRows={scoreData} />}

      {/* Sem faixas de classificação a tabela de pontuação bruta não tem significado */}
      {hasBands && (
      <div style={sectionStyle} className="avoid-break section-container">
        <h3 style={subHeaderStyle}>{t('assessmentReport.scores.title')}</h3>
        <p style={{ fontStyle: "italic", marginBottom: "15px" }}>
          {t('assessmentReport.scores.banded')}
        </p>

        <div style={tableScrollStyle}><table style={tableStyle}>
          <thead>
            <tr>
              <th style={tableHeaderStyle}>{t('assessmentReport.scores.section')}</th>
              <th style={tableHeaderStyle}>{t('assessmentReport.scores.raw')}</th>
              <th style={tableHeaderStyle}>{t('assessmentReport.scores.classification')}</th>
            </tr>
          </thead>
          <tbody>
            {scoreData.map((row, index) => (
              <tr key={row.sectionKey} style={{ backgroundColor: index % 2 === 0 ? '#f9f9f9' : 'white' }}>
                <td style={tableCellStyle}>{row.section}</td>
                <td style={{ ...tableCellStyle, textAlign: 'center' as const }}>
                  {row.maxScore > 0 ? `${row.score} / ${row.maxScore}` : row.score}
                </td>
                <td style={tableCellStyle}>
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: row.color,
                      color: getContrastInk(row.color),
                      border: '1px solid #0A0A1A',
                      borderRadius: '9999px',
                      padding: '2px 10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      WebkitPrintColorAdjust: 'exact',
                      printColorAdjust: 'exact',
                    }}
                  >
                    {row.classification}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
      )}

      <div className="page-break"></div>

      <div style={sectionStyle} className="avoid-break section-container detailed-responses">
        <h3 style={subHeaderStyle}>{t('assessmentReport.details.title')}</h3>

        <div style={sectionContentStyle} className="detailed-responses">
          {sections.map((section, sectionIndex) => {
            const sectionData = formData.sections?.[section.key] || { items: [] };
            const items = sectionData.items || [];
            if (items.length === 0) return null;

            return (
              <React.Fragment key={section.key}>
                {sectionIndex > 0 && <div className="page-break"></div>}
                <div className="sensory-section" style={{ marginBottom: "30px", pageBreakInside: "avoid" as const }}>
                  <h4 style={{ fontSize: "16px", marginBottom: "10px", color: "#444" }}>{section.title}</h4>
                  <div style={tableScrollStyle}><table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={tableHeaderStyle}>{t('assessmentForm.item')}</th>
                        <th style={tableHeaderStyle}>{t('assessmentForm.answer')}</th>
                        {hasBands && <th style={tableHeaderStyle}>{t('assessmentReport.details.value')}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item, itemIndex) => {
                        const responseText = scaleOptions.find(o => o.value === item.response)?.label || t('assessmentReport.details.unanswered');
                        const responseValue = item.response ? Number(responseValueMap[item.response]) || 0 : 0;
                        const itemDescription = item.description || `Item ${item.id}`;

                        return (
                          <tr key={item.id} style={{ backgroundColor: itemIndex % 2 === 0 ? '#f9f9f9' : 'white' }}>
                            <td style={tableCellStyle}>{itemDescription}</td>
                            <td style={{ ...tableCellStyle, textAlign: 'center' as const }}>{responseText}</td>
                            {hasBands && (
                              <td style={{ ...tableCellStyle, textAlign: 'center' as const }}>
                                {typeof responseValue === 'number' && !isNaN(responseValue) ? responseValue : 0}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table></div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      <div className="page-break"></div>

      <div style={{ marginTop: "30px", pageBreakBefore: "always" as const }}>
        <div style={{ marginBottom: "10px" }}>
          <span style={fieldLabelStyle}>{t('assessmentReport.date')}</span> {
            formData.createdAt
              ? dateFmt.format(new Date(formData.createdAt))
              : dateFmt.format(new Date())
          }
        </div>
        <div style={{ marginTop: "40px" }}>
          <div style={{ width: "60%", borderTop: "1px solid #000", marginTop: "40px" }}></div>
          <div style={{ marginTop: "5px" }}>
            {formData.examiner?.name ? (
              <>
                {formData.examiner.name}
                {formData.examiner.profession && (<span> - {formData.examiner.profession}</span>)}
              </>
            ) : (
              t('assessmentReport.signature')
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportContent;
