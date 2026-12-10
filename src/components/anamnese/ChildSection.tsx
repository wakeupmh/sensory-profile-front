import { memo } from 'react';
import ChildDataSection from '../sensory-profile/ChildDataSection';
import type { FormData as SensoryFormData } from '../sensory-profile/types';
import type { AnamneseFormData } from './types';

interface ChildSectionProps {
  formData: AnamneseFormData;
  updateFormData: (path: string, value: unknown) => void;
  disabled?: boolean;
}

const ChildSection: React.FC<ChildSectionProps> = memo(({ formData, updateFormData, disabled }) => {
  return (
    <ChildDataSection
      formData={formData as unknown as SensoryFormData}
      updateFormData={updateFormData}
      disabled={disabled}
    />
  );
});

export default ChildSection;
