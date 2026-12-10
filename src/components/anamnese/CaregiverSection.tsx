import { memo } from 'react';
import CaregiverDataSection from '../sensory-profile/CaregiverDataSection';
import type { FormData as SensoryFormData } from '../sensory-profile/types';
import type { AnamneseFormData } from './types';

interface CaregiverSectionProps {
  formData: AnamneseFormData;
  updateFormData: (path: string, value: unknown) => void;
  disabled?: boolean;
}

const CaregiverSection: React.FC<CaregiverSectionProps> = memo(({ formData, updateFormData, disabled }) => {
  return (
    <CaregiverDataSection
      formData={formData as unknown as SensoryFormData}
      updateFormData={updateFormData}
      disabled={disabled}
    />
  );
});

export default CaregiverSection;
