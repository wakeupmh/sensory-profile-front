import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex } from '@radix-ui/themes';
import { CheckIcon, EyeOpenIcon, InfoCircledIcon, ReaderIcon } from '@radix-ui/react-icons';
import { useTranslation } from 'react-i18next';
import { shortSource } from './helpers/velaNotes';
import { borders, colors, fonts, radii, shadows, spacing, typography } from '../../theme/tokens';
import type {
  SmartFormAnswerValue,
  SmartFormField,
  SmartFormPrefillEntry,
  SmartFormSchema,
} from '../../types/smartForms';
import GumroadButton from '../design-system/GumroadButton';
import GumroadCard from '../design-system/GumroadCard';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import GumroadInput from '../design-system/GumroadInput';
import GumroadModal from '../design-system/GumroadModal';
import GumroadStepper from '../design-system/GumroadStepper';
import DictateButton from '../design-system/DictateButton';
import OriginalPagePreview from './OriginalPagePreview';
import SignaturePadInput from './SignaturePadInput';

interface SmartFormWizardProps {
  schema: SmartFormSchema;
  answers: Record<string, SmartFormAnswerValue>;
  prefillMeta: Record<string, SmartFormPrefillEntry>;
  initialStep?: number;
  pageUrls: string[];
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  completing?: boolean;
  onChangeAnswers: (
    nextAnswers: Record<string, SmartFormAnswerValue>,
    nextPrefillMeta?: Record<string, SmartFormPrefillEntry>,
  ) => void;
  onStepChange: (step: number) => void;
  onComplete: () => void;
  onOpenPrint: () => void;
}

function isFieldAnswered(value: SmartFormAnswerValue | undefined): boolean {
  if (value === null || value === undefined || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

const SmartFormWizard: React.FC<SmartFormWizardProps> = ({
  schema,
  answers,
  prefillMeta,
  initialStep = 0,
  pageUrls,
  saveStatus,
  completing,
  onChangeAnswers,
  onStepChange,
  onComplete,
  onOpenPrint,
}) => {
  const { t } = useTranslation();
  const sections = useMemo(() => schema.sections ?? [], [schema.sections]);
  const [currentStep, setCurrentStep] = useState(() =>
    Math.max(0, Math.min(Math.max(0, sections.length - 1), initialStep)),
  );
  const [showOriginal, setShowOriginal] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeField, setActiveField] = useState<SmartFormField | null>(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const currentSection = sections[currentStep];

  useEffect(() => {
    if (activeField?.target?.page) {
      setPreviewPage(activeField.target.page);
    }
  }, [activeField]);

  const completedSteps = useMemo(() => {
    const set = new Set<number>();
    sections.forEach((sec, idx) => {
      const required = sec.fields.filter((f) => f.required);
      const targetFields = required.length > 0 ? required : sec.fields;
      if (targetFields.length > 0 && targetFields.every((f) => isFieldAnswered(answers[f.id]))) {
        set.add(idx);
      }
    });
    return set;
  }, [sections, answers]);

  const totalFields = useMemo(
    () => sections.reduce((sum, s) => sum + s.fields.length, 0),
    [sections],
  );
  const answeredCount = useMemo(
    () => sections.reduce((sum, s) => sum + s.fields.filter((f) => isFieldAnswered(answers[f.id])).length, 0),
    [sections, answers],
  );

  const updateAnswer = (fieldId: string, nextValue: SmartFormAnswerValue) => {
    setValidationError(null);
    const existingMeta = prefillMeta[fieldId];
    const nextMeta = existingMeta && !existingMeta.verified
      ? { ...prefillMeta, [fieldId]: { ...existingMeta, verified: true } }
      : undefined;
    onChangeAnswers({ ...answers, [fieldId]: nextValue }, nextMeta);
  };

  const verifyPrefill = (fieldId: string) => {
    const existing = prefillMeta[fieldId];
    if (!existing) return;
    onChangeAnswers(answers, {
      ...prefillMeta,
      [fieldId]: { ...existing, verified: true },
    });
  };

  const appendDictatedText = (fieldId: string, dictated: string) => {
    const prev = typeof answers[fieldId] === 'string' ? (answers[fieldId] as string) : '';
    const joined = prev.trim() ? `${prev.trim()} ${dictated.trim()}` : dictated.trim();
    updateAnswer(fieldId, joined);
  };

  const validateCurrentStep = (): boolean => {
    if (!currentSection) return true;
    const missing = currentSection.fields.filter((f) => f.required && !isFieldAnswered(answers[f.id]));
    if (missing.length > 0) {
      setValidationError(
        t('smartForms.wizard.requiredMissing', {
          count: missing.length,
          first: missing[0].label,
        }),
      );
      return false;
    }
    setValidationError(null);
    return true;
  };

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(0, Math.min(sections.length - 1, nextStep));
    setCurrentStep(clamped);
    onStepChange(clamped);
    setActiveField(sections[clamped]?.fields[0] ?? null);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (currentStep < sections.length - 1) {
      goToStep(currentStep + 1);
    } else {
      onComplete();
    }
  };

  if (!currentSection) {
    return (
      <GumroadCard color="cream" padding="lg">
        <GumroadText level="body-md" as="p">{t('smartForms.wizard.emptySchema')}</GumroadText>
      </GumroadCard>
    );
  }

  return (
    <Box ref={topRef}>
      <Flex justify="between" align="center" wrap="wrap" gap="3" mb="4">
        <Flex align="center" gap="3" wrap="wrap">
          <span
            style={{
              fontFamily: fonts.display,
              fontSize: '13px',
              fontWeight: 700,
              padding: '5px 12px',
              borderRadius: radii.pill,
              backgroundColor: colors['accent-soft'],
              color: colors['accent-ink'],
              border: borders.hairline,
            }}
          >
            {t('smartForms.wizard.progressCount', { answered: answeredCount, total: totalFields })}
          </span>
          <span
            role="status"
            style={{
              fontFamily: fonts.display,
              fontSize: '12px',
              color: saveStatus === 'error' ? colors.error : colors['ink-muted'],
            }}
          >
            {saveStatus === 'saving'
              ? t('smartForms.wizard.saving')
              : saveStatus === 'saved'
                ? t('smartForms.wizard.saved')
                : saveStatus === 'error'
                  ? t('smartForms.wizard.saveError')
                  : null}
          </span>
        </Flex>

        <Flex gap="2" wrap="wrap">
          {pageUrls.length > 0 && (
            <GumroadButton
              variant={showOriginal ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                if (window.innerWidth < 960) setMobileDrawerOpen(true);
                else setShowOriginal((prev) => !prev);
              }}
              aria-pressed={showOriginal}
            >
              <EyeOpenIcon aria-hidden="true" />
              {showOriginal ? t('smartForms.wizard.hideOriginal') : t('smartForms.wizard.showOriginal')}
            </GumroadButton>
          )}
          <GumroadButton variant="secondary" size="sm" onClick={onOpenPrint}>
            <ReaderIcon aria-hidden="true" />
            {t('smartForms.wizard.previewPrint')}
          </GumroadButton>
        </Flex>
      </Flex>

      {sections.length > 1 && (
        <GumroadStepper
          steps={sections.map((s) => ({ key: s.id, label: s.title }))}
          current={currentStep}
          completed={completedSteps}
          onStepClick={(idx) => goToStep(idx)}
        />
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: showOriginal && pageUrls.length > 0 ? 'minmax(0, 1.35fr) minmax(300px, 1fr)' : 'minmax(0, 1fr)',
          gap: spacing.lg,
          alignItems: 'start',
        }}
      >
        <Box>
          <GumroadCard color="cream" shadow="sm" padding="md" style={{ marginBottom: spacing.md }}>
            <GumroadHeading level="title-lg" as="h2">
              {currentSection.title}
            </GumroadHeading>
            {currentSection.description && (
              <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginTop: '4px' }}>
                {currentSection.description}
              </GumroadText>
            )}
          </GumroadCard>

          <Flex direction="column" gap="4">
            {currentSection.fields.map((field) => {
              const value = answers[field.id];
              const meta = prefillMeta[field.id];
              const isPrefilled = Boolean(meta);
              const isPrefilledUnverified = Boolean(meta && !meta.verified);

              return (
                <GumroadCard
                  key={field.id}
                  color="white"
                  shadow="sm"
                  padding="md"
                  style={{
                    borderColor: activeField?.id === field.id ? colors.accent : undefined,
                  }}
                >
                  <div onFocus={() => setActiveField(field)} onClick={() => setActiveField(field)}>
                    <Flex justify="between" align="start" gap="2" wrap="wrap" mb="2">
                      <Box style={{ flex: 1, minWidth: '200px' }}>
                        <label
                          htmlFor={`sf-field-${field.id}`}
                          style={{
                            display: 'block',
                            fontFamily: typography['title-sm'].font,
                            fontSize: typography['title-sm'].size,
                            fontWeight: 700,
                            color: colors.ink,
                          }}
                        >
                          {field.label}
                          {field.required && <span style={{ color: colors.error, marginLeft: '4px' }} aria-hidden="true">*</span>}
                        </label>

                        {isPrefilled && (
                          <Flex align="center" gap="2" mt="1" wrap="wrap">
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '3px 10px',
                                borderRadius: radii.pill,
                                backgroundColor: colors['accent-soft'],
                                color: colors['accent-ink'],
                                fontFamily: fonts.display,
                                fontSize: '12px',
                                fontWeight: 600,
                              }}
                            >
                              {isPrefilledUnverified
                                ? t('smartForms.wizard.prefillVerify')
                                : t('smartForms.wizard.prefillVerified')}
                              {meta?.sourceLabel ? ` · ${shortSource(meta, t)}` : ''}
                            </span>
                            {isPrefilledUnverified && (
                              <button
                                type="button"
                                onClick={() => verifyPrefill(field.id)}
                                style={{
                                  background: 'transparent',
                                  border: borders.hairline,
                                  borderRadius: radii.pill,
                                  padding: '2px 10px',
                                  fontFamily: fonts.display,
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  color: colors.ink,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <CheckIcon aria-hidden="true" />
                                {t('smartForms.wizard.confirmPrefill')}
                              </button>
                            )}
                          </Flex>
                        )}
                      </Box>

                      {(field.type === 'textarea' || field.type === 'text') && (
                        <DictateButton
                          fieldLabel={field.label}
                          onText={(text) => appendDictatedText(field.id, text)}
                        />
                      )}
                    </Flex>

                    {field.helperHint && (
                      <Flex
                        align="start"
                        gap="2"
                        mb="3"
                        style={{
                          padding: '8px 12px',
                          borderRadius: radii.md,
                          backgroundColor: colors['surface-cream'],
                          border: borders.hairline,
                        }}
                      >
                        <InfoCircledIcon style={{ marginTop: '2px', flexShrink: 0, color: colors['accent-ink'] }} aria-hidden="true" />
                        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
                          {field.helperHint}
                        </GumroadText>
                      </Flex>
                    )}

                    {field.type === 'text' && (
                      <GumroadInput
                        id={`sf-field-${field.id}`}
                        placeholder={field.placeholder ?? t('smartForms.wizard.textPlaceholder')}
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => updateAnswer(field.id, e.target.value)}
                      />
                    )}

                    {field.type === 'date' && (
                      <input
                        id={`sf-field-${field.id}`}
                        type="date"
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => updateAnswer(field.id, e.target.value)}
                        style={{
                          width: '100%',
                          maxWidth: '260px',
                          height: '48px',
                          padding: '0 14px',
                          borderRadius: radii.md,
                          border: borders.default,
                          backgroundColor: colors.canvas,
                          color: colors.ink,
                          fontFamily: typography['body-md'].font,
                          fontSize: typography['body-md'].size,
                          boxSizing: 'border-box',
                        }}
                      />
                    )}

                    {field.type === 'textarea' && (
                      <textarea
                        id={`sf-field-${field.id}`}
                        rows={3}
                        placeholder={field.placeholder ?? t('smartForms.wizard.textareaPlaceholder')}
                        value={typeof value === 'string' ? value : ''}
                        onChange={(e) => updateAnswer(field.id, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px 14px',
                          borderRadius: radii.md,
                          border: borders.default,
                          boxShadow: shadows.input,
                          backgroundColor: colors.canvas,
                          color: colors.ink,
                          fontFamily: typography['body-md'].font,
                          fontSize: typography['body-md'].size,
                          lineHeight: 1.5,
                          resize: 'vertical',
                          boxSizing: 'border-box',
                        }}
                      />
                    )}

                    {field.type === 'boolean' && (
                      <Flex gap="2" wrap="wrap" role="radiogroup" aria-label={field.label}>
                        {[
                          { val: true, label: t('smartForms.wizard.yes') },
                          { val: false, label: t('smartForms.wizard.no') },
                          { val: 'na', label: t('smartForms.wizard.na') },
                        ].map((opt) => {
                          const selected = value === opt.val;
                          return (
                            <button
                              key={String(opt.val)}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateAnswer(field.id, opt.val)}
                              style={{
                                minHeight: '44px',
                                padding: '8px 20px',
                                borderRadius: radii.pill,
                                border: selected ? `2px solid ${colors.accent}` : borders.default,
                                backgroundColor: selected ? colors['accent-soft'] : colors.canvas,
                                color: selected ? colors['accent-ink'] : colors.ink,
                                fontFamily: fonts.display,
                                fontWeight: 700,
                                fontSize: '14px',
                                cursor: 'pointer',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </Flex>
                    )}

                    {field.type === 'single_choice' && (
                      <div
                        role="radiogroup"
                        aria-label={field.label}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                          gap: spacing.xs,
                        }}
                      >
                        {(field.options ?? []).map((opt) => {
                          const selected = value === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => updateAnswer(field.id, opt.value)}
                              style={{
                                minHeight: '48px',
                                padding: '10px 14px',
                                borderRadius: radii.md,
                                border: selected ? `2px solid ${colors.accent}` : borders.default,
                                backgroundColor: selected ? colors['accent-soft'] : colors.canvas,
                                color: selected ? colors['accent-ink'] : colors.ink,
                                fontFamily: fonts.display,
                                fontWeight: selected ? 700 : 500,
                                fontSize: '14px',
                                textAlign: 'left',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              <span>{opt.label}</span>
                              {selected && <CheckIcon aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {field.type === 'multi_choice' && (
                      <div
                        role="group"
                        aria-label={field.label}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                          gap: spacing.xs,
                        }}
                      >
                        {(field.options ?? []).map((opt) => {
                          const currentList = Array.isArray(value) ? value.map(String) : [];
                          const checked = currentList.includes(opt.value);
                          const toggle = () => {
                            const next = checked
                              ? currentList.filter((v) => v !== opt.value)
                              : [...currentList, opt.value];
                            updateAnswer(field.id, next);
                          };
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={toggle}
                              style={{
                                minHeight: '48px',
                                padding: '10px 14px',
                                borderRadius: radii.md,
                                border: checked ? `2px solid ${colors.accent}` : borders.default,
                                backgroundColor: checked ? colors['accent-soft'] : colors.canvas,
                                color: checked ? colors['accent-ink'] : colors.ink,
                                fontFamily: fonts.display,
                                fontWeight: checked ? 700 : 500,
                                fontSize: '14px',
                                textAlign: 'left',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                cursor: 'pointer',
                              }}
                            >
                              <span>{opt.label}</span>
                              {checked && <CheckIcon aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {field.type === 'scale' && (
                      <Box>
                        <Flex gap="2" wrap="wrap" role="radiogroup" aria-label={field.label}>
                          {(() => {
                            const min = field.scaleMin ?? 1;
                            const max = field.scaleMax ?? 5;
                            const steps = Array.from({ length: Math.max(2, max - min + 1) }, (_, idx) => min + idx);
                            return steps.map((num) => {
                              const selected = Number(value) === num;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() => updateAnswer(field.id, num)}
                                  style={{
                                    minWidth: '48px',
                                    minHeight: '48px',
                                    borderRadius: radii.md,
                                    border: selected ? `2px solid ${colors.accent}` : borders.default,
                                    backgroundColor: selected ? colors.accent : colors.canvas,
                                    color: selected ? colors['ink-on-brand'] : colors.ink,
                                    fontFamily: fonts.display,
                                    fontWeight: 700,
                                    fontSize: '16px',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {num}
                                </button>
                              );
                            });
                          })()}
                        </Flex>
                        {(field.scaleMinLabel || field.scaleMaxLabel) && (
                          <Flex justify="between" mt="1">
                            <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMinLabel}</GumroadText>
                            <GumroadText level="caption" as="span" color={colors['ink-muted']}>{field.scaleMaxLabel}</GumroadText>
                          </Flex>
                        )}
                      </Box>
                    )}

                    {field.type === 'signature' && (
                      <SignaturePadInput
                        value={typeof value === 'string' ? value : ''}
                        onChange={(val) => updateAnswer(field.id, val)}
                        fieldLabel={field.label}
                      />
                    )}

                    {field.originalLabel && field.originalLabel !== field.label && (
                      <details style={{ marginTop: spacing.xs }}>
                        <summary
                          style={{
                            cursor: 'pointer',
                            fontFamily: fonts.display,
                            fontSize: '12px',
                            color: colors['ink-muted'],
                          }}
                        >
                          {t('smartForms.wizard.originalWording')}
                        </summary>
                        <GumroadText level="caption" as="p" color={colors['ink-muted']} style={{ marginTop: '4px' }}>
                          “{field.originalLabel}”
                        </GumroadText>
                      </details>
                    )}
                  </div>
                </GumroadCard>
              );
            })}
          </Flex>

          {validationError && (
            <GumroadCard color="salmon" shadow="sm" padding="sm" role="alert" style={{ marginTop: spacing.md }}>
              <GumroadText level="body-sm" as="p" style={{ fontWeight: 700 }}>
                {validationError}
              </GumroadText>
            </GumroadCard>
          )}

          <Flex justify="between" align="center" mt="6" gap="3" wrap="wrap">
            <GumroadButton
              variant="secondary"
              disabled={currentStep === 0}
              onClick={() => goToStep(currentStep - 1)}
            >
              {t('smartForms.wizard.prevSection')}
            </GumroadButton>
            <GumroadButton
              variant="primary"
              loading={completing}
              onClick={handleNext}
            >
              {currentStep < sections.length - 1
                ? t('smartForms.wizard.nextSection')
                : t('smartForms.wizard.finishAndPrint')}
            </GumroadButton>
          </Flex>
        </Box>

        {showOriginal && pageUrls.length > 0 && (
          <div style={{ position: 'sticky', top: '20px' }}>
            <OriginalPagePreview
              pageUrls={pageUrls}
              activePage={previewPage}
              onPageChange={setPreviewPage}
              activeField={activeField}
            />
          </div>
        )}
      </div>

      <GumroadModal
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title={t('smartForms.preview.originalPageTitle')}
        variant="sheet"
      >
        <OriginalPagePreview
          pageUrls={pageUrls}
          activePage={previewPage}
          onPageChange={setPreviewPage}
          activeField={activeField}
        />
      </GumroadModal>
    </Box>
  );
};

export default SmartFormWizard;
