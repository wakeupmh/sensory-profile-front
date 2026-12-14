import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors } from '../../theme/tokens';
import { progressId, sectionItemIds, type RightsSectionDef } from './rightsContent';

interface RightsSectionCardProps {
  section: RightsSectionDef;
  checked: string[];
  onToggle: (id: string) => void;
}

export default function RightsSectionCard({ section, checked, onToggle }: RightsSectionCardProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const ids = sectionItemIds(section);
  const done = ids.filter((id) => checked.includes(id)).length;
  const rawFacts: unknown = t(`rights.sections.${section.id}.facts`, { returnObjects: true });
  const facts = Array.isArray(rawFacts) ? (rawFacts as string[]) : [];

  const renderItems = (kind: 'steps' | 'documents', items: string[]) => (
    <ul className="rights-checklist">
      {items.map((item) => {
        const id = progressId(section.id, kind, item);
        const inputId = `${baseId}-${kind}-${item}`;
        return (
          <li key={id} className="rights-checklist__item">
            <input
              id={inputId}
              type="checkbox"
              checked={checked.includes(id)}
              onChange={() => onToggle(id)}
            />
            <label htmlFor={inputId}>{t(`rights.sections.${section.id}.${kind}.${item}`)}</label>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section className="rights-card" aria-labelledby={`${baseId}-title`}>
      <Flex direction="column" gap="3">
        <div className="rights-card__head">
          <h2 id={`${baseId}-title`} className="rights-card__title">{t(`rights.sections.${section.id}.title`)}</h2>
          <span className="rights-card__progress" aria-live="polite">
            {t('rights.page.progress', { done, total: ids.length })}
          </span>
        </div>
        <GumroadText level="body-sm" as="p" color={colors.ink}>
          {t(`rights.sections.${section.id}.summary`)}
        </GumroadText>

        <ul className="rights-card__facts">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>

        <h3 className="rights-card__subtitle">{t('rights.stepsTitle')}</h3>
        {renderItems('steps', section.steps)}

        <h3 className="rights-card__subtitle">{t('rights.documentsTitle')}</h3>
        {renderItems('documents', section.documents)}

        <p className="rights-card__disclaimer">{t('rights.disclaimer')}</p>
      </Flex>
    </section>
  );
}
