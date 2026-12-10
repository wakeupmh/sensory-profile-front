import GumroadCard from '../design-system/GumroadCard';
import ChildSection from './ChildSection';
import CaregiverSection from './CaregiverSection';
import ClinicalHistorySection from './ClinicalHistorySection';
import { emptyClinicalHistory, type AnamneseFormData } from './types';

export const emptyAnamneseFormData = (): AnamneseFormData => ({
  child: { name: '', birthDate: '', gender: 'male', nationalIdentity: '', otherInfo: '', age: 0 },
  caregiver: { name: '', relationship: '', contact: '' },
  clinicalHistory: emptyClinicalHistory(),
});

const noop = () => {};

export function AnamneseReadOnlyContent({ data }: { data: AnamneseFormData }) {
  return (
    <GumroadCard color="white" shadow="md" padding="lg">
      <ChildSection formData={data} updateFormData={noop} disabled />
      <CaregiverSection formData={data} updateFormData={noop} disabled />
      <ClinicalHistorySection formData={data} updateFormData={noop} disabled />
    </GumroadCard>
  );
}
