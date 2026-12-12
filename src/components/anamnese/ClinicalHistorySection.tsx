import { memo, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Box, Flex } from '@radix-ui/themes';
import { ChevronDownIcon, ChevronUpIcon } from '@radix-ui/react-icons';
import FastTextField from '../sensory-profile/FastTextField';
import FastSelect from '../sensory-profile/FastSelect';
import FastTextArea from './FastTextArea';
import type { AnamneseFormData } from './types';
import { borders, colors, fonts, radii, shadows, spacing } from '../../theme/tokens';
import GumroadHeading from '../design-system/GumroadHeading';
import GumroadButton from '../design-system/GumroadButton';

interface ClinicalHistorySectionProps {
  formData: AnamneseFormData;
  updateFormData: (path: string, value: unknown) => void;
  disabled?: boolean;
}

type DomainKey = 'complaint' | 'gestation' | 'development' | 'health' | 'school' | 'family';
const ALL_DOMAINS: readonly DomainKey[] = ['complaint', 'gestation', 'development', 'health', 'school', 'family'];

const boolToSelect = (v: boolean | null): string => (v === true ? 'yes' : v === false ? 'no' : '');
const selectToBool = (v: string): boolean | null => (v === 'yes' ? true : v === 'no' ? false : null);

const parseNumberOrNull = (value: string): number | null => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const numAsString = (v: number | null | undefined): string =>
  v === null || v === undefined ? '' : String(v);

function countFilled(values: unknown[]): number {
  return values.filter((v) => v !== null && v !== undefined && v !== '').length;
}

interface AccordionCardProps {
  domainKey: DomainKey;
  title: string;
  filled: number;
  total: number;
  requiredBadge?: string;
  isOpen: boolean;
  onToggle: (key: DomainKey) => void;
  children: React.ReactNode;
}

const AccordionCard: React.FC<AccordionCardProps> = ({
  domainKey,
  title,
  filled,
  total,
  requiredBadge,
  isOpen,
  onToggle,
  children,
}) => (
  <Box
    mb="4"
    style={{
      border: borders.default,
      borderRadius: radii.lg,
      backgroundColor: colors.surface,
      boxShadow: shadows['card-sm'],
      overflow: 'hidden',
    }}
  >
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={() => onToggle(domainKey)}
      style={{
        width: '100%',
        minHeight: '52px',
        padding: `${spacing.sm} ${spacing.md}`,
        backgroundColor: isOpen ? colors['accent-soft'] : colors.surface,
        border: 'none',
        borderBottom: isOpen ? borders.default : 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <Flex align="center" gap="2" wrap="wrap" style={{ flex: 1, minWidth: 0 }}>
        <GumroadHeading level="title-md" as="h3" style={{ margin: 0 }}>
          {title}
        </GumroadHeading>
        {requiredBadge && (
          <Badge color="red" variant="soft" style={{ fontFamily: fonts.display }}>
            {requiredBadge}
          </Badge>
        )}
      </Flex>
      <Flex align="center" gap="2" style={{ flexShrink: 0 }}>
        <Badge
          color={filled > 0 ? 'teal' : 'gray'}
          variant="soft"
          style={{
            border: `1.5px solid ${colors.border}`,
            borderRadius: radii.pill,
            fontFamily: fonts.display,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {filled}/{total}
        </Badge>
        {isOpen ? <ChevronUpIcon width={18} height={18} aria-hidden="true" /> : <ChevronDownIcon width={18} height={18} aria-hidden="true" />}
      </Flex>
    </button>
    {isOpen && (
      <Box style={{ padding: spacing.md }}>
        {children}
      </Box>
    )}
  </Box>
);

const ClinicalHistorySection: React.FC<ClinicalHistorySectionProps> = memo(({ formData, updateFormData, disabled }) => {
  const { t } = useTranslation();
  const ch = formData.clinicalHistory;

  const [openDomains, setOpenDomains] = useState<Set<DomainKey>>(() =>
    disabled ? new Set(ALL_DOMAINS) : new Set<DomainKey>(['complaint']),
  );

  const toggleDomain = useCallback((key: DomainKey) => {
    setOpenDomains((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const allExpanded = openDomains.size === ALL_DOMAINS.length;
  const toggleAll = () => {
    setOpenDomains(allExpanded ? new Set<DomainKey>(['complaint']) : new Set(ALL_DOMAINS));
  };

  const yesNoOptions = useMemo(() => ['yes', 'no'].map((value) => ({ value, label: t(`cAnamnese.opt.${value}`) })), [t]);
  const deliveryOptions = useMemo(() => ['vaginal', 'cesarean', 'forceps', 'other'].map((value) => ({ value, label: t(`cAnamnese.opt.${value}`) })), [t]);
  const shiftOptions = useMemo(() => ['morning', 'afternoon', 'full'].map((value) => ({ value, label: t(`cAnamnese.opt.${value}`) })), [t]);

  const handleText = useCallback(
    (path: string) => (_name: string, value: string) => {
      updateFormData(`clinicalHistory.${path}`, value);
    },
    [updateFormData],
  );

  const handleNumber = useCallback(
    (path: string) => (_name: string, value: string) => {
      updateFormData(`clinicalHistory.${path}`, parseNumberOrNull(value));
    },
    [updateFormData],
  );

  const handleBool = useCallback(
    (path: string) => (_name: string, value: string) => {
      updateFormData(`clinicalHistory.${path}`, selectToBool(value));
    },
    [updateFormData],
  );

  const handleSelect = useCallback(
    (path: string) => (_name: string, value: string) => {
      updateFormData(`clinicalHistory.${path}`, value);
    },
    [updateFormData],
  );

  const complaintVals = [ch.queixa.mainComplaint, ch.queixa.complaintOnset, ch.queixa.previousTreatments];
  const gestationVals = [
    ch.gestation.plannedPregnancy,
    ch.gestation.deliveryType,
    ch.gestation.prenatalCareDetails,
    ch.gestation.complications,
    ch.gestation.medicationsDuringPregnancy,
    ch.gestation.gestationalAgeWeeks,
    ch.gestation.birthWeightGrams,
    ch.gestation.birthLengthCm,
    ch.gestation.apgar1min,
    ch.gestation.apgar5min,
    ch.gestation.neonatalIntercurrences,
  ];
  const developmentVals = [
    ch.development.heldHeadMonths,
    ch.development.sattMonths,
    ch.development.crawledMonths,
    ch.development.walkedMonths,
    ch.development.firstWordsMonths,
    ch.development.firstSentencesMonths,
    ch.development.sphincterControlMonths,
    ch.development.currentMotorObservations,
    ch.development.currentLanguageObservations,
  ];
  const healthVals = [
    ch.health.allergies,
    ch.health.chronicConditions,
    ch.health.currentMedications,
    ch.health.pastSurgeries,
    ch.health.hospitalizations,
    ch.health.recurrentIllnesses,
    ch.health.sleepPattern,
    ch.health.feedingPattern,
  ];
  const schoolVals = [
    ch.school.attendsSchool,
    ch.school.shift,
    ch.school.schoolName,
    ch.school.grade,
    ch.school.academicPerformance,
    ch.school.socialBehaviorAtSchool,
    ch.school.hasSupportTeacher,
    ch.school.supportDetails,
  ];
  const familyVals = [
    ch.family.livesWith,
    ch.family.parentsMaritalStatus,
    ch.family.siblings,
    ch.family.familyHistoryOfDisorders,
    ch.family.socioeconomicNotes,
    ch.family.additionalNotes,
  ];

  return (
    <Box mb="6">
      <Flex justify="between" align="center" gap="3" wrap="wrap" mb="4">
        <GumroadHeading level="display-sm" as="h2" style={{ margin: 0 }}>
          {t('cAnamnese.clinicalHistory')}
        </GumroadHeading>
        <GumroadButton type="button" variant="secondary" size="sm" onClick={toggleAll}>
          {allExpanded
            ? t('formsUx.collapseAll', { defaultValue: 'Recolher seções' })
            : t('formsUx.expandAll', { defaultValue: 'Expandir todas' })}
        </GumroadButton>
      </Flex>

      {/* Queixa */}
      <AccordionCard
        domainKey="complaint"
        title={t('cAnamnese.sec.complaint')}
        filled={countFilled(complaintVals)}
        total={complaintVals.length}
        requiredBadge={t('formsUx.requiredSection', { defaultValue: 'Obrigatório' })}
        isOpen={openDomains.has('complaint')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <FastTextArea
            name="mainComplaint"
            label={t('cAnamnese.f.mainComplaint.label')}
            placeholder={t('cAnamnese.f.mainComplaint.placeholder')}
            initialValue={ch.queixa.mainComplaint}
            onValueChange={handleText('queixa.mainComplaint')}
            disabled={disabled}
            enableDictation
            required
          />
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="complaintOnset"
                label={t('cAnamnese.f.complaintOnset.label')}
                placeholder={t('cAnamnese.f.complaintOnset.placeholder')}
                initialValue={ch.queixa.complaintOnset}
                onValueChange={handleText('queixa.complaintOnset')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="previousTreatments"
                label={t('cAnamnese.f.previousTreatments.label')}
                placeholder={t('cAnamnese.f.previousTreatments.placeholder')}
                initialValue={ch.queixa.previousTreatments}
                onValueChange={handleText('queixa.previousTreatments')}
                disabled={disabled}
              />
            </Box>
          </Flex>
        </Flex>
      </AccordionCard>

      {/* Gestação e parto */}
      <AccordionCard
        domainKey="gestation"
        title={t('cAnamnese.sec.gestation')}
        filled={countFilled(gestationVals)}
        total={gestationVals.length}
        isOpen={openDomains.has('gestation')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastSelect
                name="plannedPregnancy"
                label={t('cAnamnese.f.plannedPregnancy.label')}
                options={yesNoOptions}
                initialValue={boolToSelect(ch.gestation.plannedPregnancy)}
                onValueChange={handleBool('gestation.plannedPregnancy')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastSelect
                name="deliveryType"
                label={t('cAnamnese.f.deliveryType.label')}
                options={deliveryOptions}
                initialValue={ch.gestation.deliveryType}
                onValueChange={handleSelect('gestation.deliveryType')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <FastTextArea
            name="prenatalCareDetails"
            label={t('cAnamnese.f.prenatalCareDetails.label')}
            placeholder={t('cAnamnese.f.prenatalCareDetails.placeholder')}
            initialValue={ch.gestation.prenatalCareDetails}
            onValueChange={handleText('gestation.prenatalCareDetails')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="complications"
            label={t('cAnamnese.f.complications.label')}
            placeholder={t('cAnamnese.f.complications.placeholder')}
            initialValue={ch.gestation.complications}
            onValueChange={handleText('gestation.complications')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="medicationsDuringPregnancy"
            label={t('cAnamnese.f.medicationsDuringPregnancy.label')}
            placeholder={t('cAnamnese.f.medicationsDuringPregnancy.placeholder')}
            initialValue={ch.gestation.medicationsDuringPregnancy}
            onValueChange={handleText('gestation.medicationsDuringPregnancy')}
            disabled={disabled}
            enableDictation
          />
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="gestationalAgeWeeks"
                label={t('cAnamnese.f.gestationalAgeWeeks.label')}
                type="number"
                initialValue={numAsString(ch.gestation.gestationalAgeWeeks)}
                onValueChange={handleNumber('gestation.gestationalAgeWeeks')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="birthWeightGrams"
                label={t('cAnamnese.f.birthWeightGrams.label')}
                type="number"
                initialValue={numAsString(ch.gestation.birthWeightGrams)}
                onValueChange={handleNumber('gestation.birthWeightGrams')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="birthLengthCm"
                label={t('cAnamnese.f.birthLengthCm.label')}
                type="number"
                initialValue={numAsString(ch.gestation.birthLengthCm)}
                onValueChange={handleNumber('gestation.birthLengthCm')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="apgar1min"
                label={t('cAnamnese.f.apgar1min.label')}
                type="number"
                initialValue={numAsString(ch.gestation.apgar1min)}
                onValueChange={handleNumber('gestation.apgar1min')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="apgar5min"
                label={t('cAnamnese.f.apgar5min.label')}
                type="number"
                initialValue={numAsString(ch.gestation.apgar5min)}
                onValueChange={handleNumber('gestation.apgar5min')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <FastTextArea
            name="neonatalIntercurrences"
            label={t('cAnamnese.f.neonatalIntercurrences.label')}
            placeholder={t('cAnamnese.f.neonatalIntercurrences.placeholder')}
            initialValue={ch.gestation.neonatalIntercurrences}
            onValueChange={handleText('gestation.neonatalIntercurrences')}
            disabled={disabled}
            enableDictation
          />
        </Flex>
      </AccordionCard>

      {/* Desenvolvimento */}
      <AccordionCard
        domainKey="development"
        title={t('cAnamnese.sec.development')}
        filled={countFilled(developmentVals)}
        total={developmentVals.length}
        isOpen={openDomains.has('development')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }} wrap="wrap">
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="heldHeadMonths"
                label={t('cAnamnese.f.heldHeadMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.heldHeadMonths)}
                onValueChange={handleNumber('development.heldHeadMonths')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="sattMonths"
                label={t('cAnamnese.f.sattMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.sattMonths)}
                onValueChange={handleNumber('development.sattMonths')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="crawledMonths"
                label={t('cAnamnese.f.crawledMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.crawledMonths)}
                onValueChange={handleNumber('development.crawledMonths')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="walkedMonths"
                label={t('cAnamnese.f.walkedMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.walkedMonths)}
                onValueChange={handleNumber('development.walkedMonths')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }} wrap="wrap">
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="firstWordsMonths"
                label={t('cAnamnese.f.firstWordsMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.firstWordsMonths)}
                onValueChange={handleNumber('development.firstWordsMonths')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="firstSentencesMonths"
                label={t('cAnamnese.f.firstSentencesMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.firstSentencesMonths)}
                onValueChange={handleNumber('development.firstSentencesMonths')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1, minWidth: 180 }}>
              <FastTextField
                name="sphincterControlMonths"
                label={t('cAnamnese.f.sphincterControlMonths.label')}
                type="number"
                initialValue={numAsString(ch.development.sphincterControlMonths)}
                onValueChange={handleNumber('development.sphincterControlMonths')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <FastTextArea
            name="currentMotorObservations"
            label={t('cAnamnese.f.currentMotorObservations.label')}
            placeholder={t('cAnamnese.f.currentMotorObservations.placeholder')}
            initialValue={ch.development.currentMotorObservations}
            onValueChange={handleText('development.currentMotorObservations')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="currentLanguageObservations"
            label={t('cAnamnese.f.currentLanguageObservations.label')}
            placeholder={t('cAnamnese.f.currentLanguageObservations.placeholder')}
            initialValue={ch.development.currentLanguageObservations}
            onValueChange={handleText('development.currentLanguageObservations')}
            disabled={disabled}
            enableDictation
          />
        </Flex>
      </AccordionCard>

      {/* Saúde */}
      <AccordionCard
        domainKey="health"
        title={t('cAnamnese.sec.health')}
        filled={countFilled(healthVals)}
        total={healthVals.length}
        isOpen={openDomains.has('health')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="allergies"
                label={t('cAnamnese.f.allergies.label')}
                initialValue={ch.health.allergies}
                onValueChange={handleText('health.allergies')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="chronicConditions"
                label={t('cAnamnese.f.chronicConditions.label')}
                initialValue={ch.health.chronicConditions}
                onValueChange={handleText('health.chronicConditions')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="currentMedications"
                label={t('cAnamnese.f.currentMedications.label')}
                initialValue={ch.health.currentMedications}
                onValueChange={handleText('health.currentMedications')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="pastSurgeries"
                label={t('cAnamnese.f.pastSurgeries.label')}
                initialValue={ch.health.pastSurgeries}
                onValueChange={handleText('health.pastSurgeries')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="hospitalizations"
                label={t('cAnamnese.f.hospitalizations.label')}
                initialValue={ch.health.hospitalizations}
                onValueChange={handleText('health.hospitalizations')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="recurrentIllnesses"
                label={t('cAnamnese.f.recurrentIllnesses.label')}
                placeholder={t('cAnamnese.f.recurrentIllnesses.placeholder')}
                initialValue={ch.health.recurrentIllnesses}
                onValueChange={handleText('health.recurrentIllnesses')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="sleepPattern"
                label={t('cAnamnese.f.sleepPattern.label')}
                initialValue={ch.health.sleepPattern}
                onValueChange={handleText('health.sleepPattern')}
                disabled={disabled}
                enableDictation
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextArea
                name="feedingPattern"
                label={t('cAnamnese.f.feedingPattern.label')}
                initialValue={ch.health.feedingPattern}
                onValueChange={handleText('health.feedingPattern')}
                disabled={disabled}
                enableDictation
              />
            </Box>
          </Flex>
        </Flex>
      </AccordionCard>

      {/* Escola */}
      <AccordionCard
        domainKey="school"
        title={t('cAnamnese.sec.school')}
        filled={countFilled(schoolVals)}
        total={schoolVals.length}
        isOpen={openDomains.has('school')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastSelect
                name="attendsSchool"
                label={t('cAnamnese.f.attendsSchool.label')}
                options={yesNoOptions}
                initialValue={boolToSelect(ch.school.attendsSchool)}
                onValueChange={handleBool('school.attendsSchool')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastSelect
                name="shift"
                label={t('cAnamnese.f.shift.label')}
                options={shiftOptions}
                initialValue={ch.school.shift}
                onValueChange={handleSelect('school.shift')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="schoolName"
                label={t('cAnamnese.f.schoolName.label')}
                initialValue={ch.school.schoolName}
                onValueChange={handleText('school.schoolName')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="grade"
                label={t('cAnamnese.f.grade.label')}
                initialValue={ch.school.grade}
                onValueChange={handleText('school.grade')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <FastTextArea
            name="academicPerformance"
            label={t('cAnamnese.f.academicPerformance.label')}
            initialValue={ch.school.academicPerformance}
            onValueChange={handleText('school.academicPerformance')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="socialBehaviorAtSchool"
            label={t('cAnamnese.f.socialBehaviorAtSchool.label')}
            initialValue={ch.school.socialBehaviorAtSchool}
            onValueChange={handleText('school.socialBehaviorAtSchool')}
            disabled={disabled}
            enableDictation
          />
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastSelect
                name="hasSupportTeacher"
                label={t('cAnamnese.f.hasSupportTeacher.label')}
                options={yesNoOptions}
                initialValue={boolToSelect(ch.school.hasSupportTeacher)}
                onValueChange={handleBool('school.hasSupportTeacher')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 2 }}>
              <FastTextField
                name="supportDetails"
                label={t('cAnamnese.f.supportDetails.label')}
                initialValue={ch.school.supportDetails}
                onValueChange={handleText('school.supportDetails')}
                disabled={disabled}
              />
            </Box>
          </Flex>
        </Flex>
      </AccordionCard>

      {/* Família */}
      <AccordionCard
        domainKey="family"
        title={t('cAnamnese.sec.family')}
        filled={countFilled(familyVals)}
        total={familyVals.length}
        isOpen={openDomains.has('family')}
        onToggle={toggleDomain}
      >
        <Flex direction="column" gap="3">
          <Flex gap="4" direction={{ initial: 'column', sm: 'row' }}>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="livesWith"
                label={t('cAnamnese.f.livesWith.label')}
                placeholder={t('cAnamnese.f.livesWith.placeholder')}
                initialValue={ch.family.livesWith}
                onValueChange={handleText('family.livesWith')}
                disabled={disabled}
              />
            </Box>
            <Box style={{ flex: 1 }}>
              <FastTextField
                name="parentsMaritalStatus"
                label={t('cAnamnese.f.parentsMaritalStatus.label')}
                initialValue={ch.family.parentsMaritalStatus}
                onValueChange={handleText('family.parentsMaritalStatus')}
                disabled={disabled}
              />
            </Box>
          </Flex>
          <FastTextField
            name="siblings"
            label={t('cAnamnese.f.siblings.label')}
            initialValue={ch.family.siblings}
            onValueChange={handleText('family.siblings')}
            disabled={disabled}
          />
          <FastTextArea
            name="familyHistoryOfDisorders"
            label={t('cAnamnese.f.familyHistoryOfDisorders.label')}
            initialValue={ch.family.familyHistoryOfDisorders}
            onValueChange={handleText('family.familyHistoryOfDisorders')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="socioeconomicNotes"
            label={t('cAnamnese.f.socioeconomicNotes.label')}
            initialValue={ch.family.socioeconomicNotes}
            onValueChange={handleText('family.socioeconomicNotes')}
            disabled={disabled}
            enableDictation
          />
          <FastTextArea
            name="additionalNotes"
            label={t('cAnamnese.f.additionalNotes.label')}
            initialValue={ch.family.additionalNotes}
            onValueChange={handleText('family.additionalNotes')}
            disabled={disabled}
            enableDictation
          />
        </Flex>
      </AccordionCard>
    </Box>
  );
});

ClinicalHistorySection.displayName = 'ClinicalHistorySection';

export default ClinicalHistorySection;
