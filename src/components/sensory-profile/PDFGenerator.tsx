import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { DownloadIcon } from "@radix-ui/react-icons";
import ReportContent from "./ReportContent";
import { FormData } from "./types";
import GumroadButton from "../design-system/GumroadButton";
import PrintBrandHeader from "../brand/PrintBrandHeader";

interface PDFGeneratorProps {
  formData: FormData;
  assessmentId?: string;
}

const PDFGenerator: React.FC<PDFGeneratorProps> = ({ formData, assessmentId }) => {
  const { t } = useTranslation();
  const contentRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    if (isGenerating) return;

    setIsGenerating(true);
    try {
      const style = document.createElement('style');
      style.id = 'print-style';
      style.innerHTML = `
        @media print {
          @page {
            size: A4;
            margin: 15mm;
            color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          /* Hide everything first */
          body * {
            visibility: hidden !important;
          }

          /* Show only print content */
          #print-content, #print-content * {
            visibility: visible !important;
          }

          #print-content {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          .page-break {
            page-break-after: always !important;
            break-after: page !important;
          }

          .section-container {
            page-break-before: always !important;
            break-before: page !important;
          }

          .first-section {
            page-break-before: avoid !important;
            break-before: avoid !important;
          }

          .avoid-break {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          .print-only {
            display: block !important;
          }

          .screen-only {
            display: none !important;
          }

          svg {
            max-width: 100% !important;
            height: auto !important;
          }

          * {
            color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }

          th, td {
            border: 1px solid #333 !important;
            padding: 5px 8px !important;
            font-size: 11px !important;
          }
        }
      `;
      document.head.appendChild(style);

      if (contentRef.current) {
        contentRef.current.style.display = 'block';
      }

      await new Promise(resolve => setTimeout(resolve, 300));

      window.focus();
      window.print();

      setTimeout(() => {
        try {
          if (contentRef.current) {
            contentRef.current.style.display = 'none';
          }
          const printStyle = document.getElementById('print-style');
          if (printStyle && printStyle.parentNode) {
            printStyle.parentNode.removeChild(printStyle);
          }
        } catch (cleanupError) {
          console.warn('Error during cleanup:', cleanupError);
        } finally {
          setIsGenerating(false);
        }
      }, 1000);

    } catch (error) {
      console.error('Error generating PDF:', error);
      alert(t('assessmentReport.pdf.error'));
      setIsGenerating(false);
    }
  };

  return (
    <div>
      <GumroadButton
        variant="primary"
        size="sm"
        onClick={generatePDF}
        disabled={isGenerating}
        loading={isGenerating}
      >
        <DownloadIcon aria-hidden="true" />
        {isGenerating ? t('assessmentReport.pdf.generating') : t('assessmentReport.pdf.generate')}
      </GumroadButton>
      <div
        id="print-content"
        ref={contentRef}
        style={{
          display: "none",
          backgroundColor: "#ffffff",
          padding: "20px",
          maxWidth: "800px",
          margin: "0 auto"
        }}
      >
        <PrintBrandHeader title={t('printBrand.sensoryProfile')} childName={formData.child?.name || undefined} />
        <ReportContent formData={formData} assessmentId={assessmentId} />
      </div>
    </div>
  );
};

export default PDFGenerator;
