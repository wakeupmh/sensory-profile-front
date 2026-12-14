import { Fragment, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Cross2Icon, MagnifyingGlassIcon } from '@radix-ui/react-icons';
import {
  LEARNING_CATEGORIES,
  LEARNING_CATEGORY_COLORS,
  LEARNING_OUTCOMES,
  LEARNING_OUTCOME_COLORS,
  type LearningCategory,
  type LearningOutcome,
} from '../../types/learnings';
import { confirmTap } from '../../utils/haptics';

type Tone = (typeof LEARNING_CATEGORY_COLORS)[LearningCategory] | (typeof LEARNING_OUTCOME_COLORS)[LearningOutcome];

const dotColor = (tone: Tone): string =>
  tone === 'cream' ? 'var(--color-ink-muted)' : `var(--color-brand-${tone})`;

interface Chip {
  key: string;
  label: string;
  tone?: Tone;
  selected: boolean;
  onToggle: () => void;
}

interface LensChipProps {
  label: string;
  tone?: Tone;
  active: boolean;
  onToggle: () => void;
}

function LensChip({ label, tone, active, onToggle }: LensChipProps) {
  return (
    <button
      type="button"
      className="vela-lens__chip"
      aria-pressed={active}
      onClick={() => {
        confirmTap();
        onToggle();
      }}
    >
      {tone && <span aria-hidden="true" className="vela-lens__dot" style={{ background: dotColor(tone) }} />}
      {label}
    </button>
  );
}

export interface LearningsLensProps {
  search: string;
  onSearch: (value: string) => void;
  category: LearningCategory | null;
  onCategory: (value: LearningCategory | null) => void;
  outcome: LearningOutcome | null;
  onOutcome: (value: LearningOutcome | null) => void;
  archived: boolean;
  onArchived: (value: boolean) => void;
  /** Results for the current lens; null while the first page loads. */
  total: number | null;
  /** Frequent words from what is on screen, offered as one-tap searches. */
  suggestedTags: string[];
  onClear: () => void;
}

/**
 * One search line and one row of chips, in place of three labelled rows of
 * pills. Every chip toggles: tap to look through it, tap again to let go.
 * The count answers at once, so each tap shows what it changed.
 */
export default function LearningsLens({
  search,
  onSearch,
  category,
  onCategory,
  outcome,
  onOutcome,
  archived,
  onArchived,
  total,
  suggestedTags,
  onClear,
}: LearningsLensProps) {
  const { t } = useTranslation();
  const narrowed = category !== null || outcome !== null || archived || search.trim() !== '';
  const tags = search.trim() === '' ? suggestedTags : [];

  const outcomeChips: Chip[] = LEARNING_OUTCOMES.map((value) => ({
    key: `o-${value}`,
    label: t(`learnings.outcomes.${value}`),
    tone: LEARNING_OUTCOME_COLORS[value],
    selected: outcome === value,
    onToggle: () => onOutcome(outcome === value ? null : value),
  }));
  const categoryChips: Chip[] = LEARNING_CATEGORIES.map((value) => ({
    key: `c-${value}`,
    label: t(`learnings.categories.${value}`),
    tone: LEARNING_CATEGORY_COLORS[value],
    selected: category === value,
    onToggle: () => onCategory(category === value ? null : value),
  }));
  const archivedChip: Chip = {
    key: 'archived',
    label: t('learnings.lens.archived'),
    selected: archived,
    onToggle: () => onArchived(!archived),
  };
  // What you chose moves to the front, so it never scrolls out of sight.
  const all = [outcomeChips, categoryChips, [archivedChip]];
  const chosen = all.flat().filter((chip) => chip.selected);
  const groups = all.map((group) => group.filter((chip) => !chip.selected));

  const rowRef = useRef<HTMLDivElement>(null);
  const chosenKey = chosen.map((chip) => chip.key).join('|');
  useEffect(() => {
    rowRef.current?.scrollTo?.({ left: 0, behavior: 'smooth' });
  }, [chosenKey]);

  return (
    <div className="vela-lens">
      <div className="vela-lens__search">
        <label htmlFor="learnings-search" className="sr-only">
          {t('learnings.searchLabel')}
        </label>
        <MagnifyingGlassIcon aria-hidden="true" className="vela-lens__search-icon" />
        <input
          id="learnings-search"
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t('learnings.lens.searchPlaceholder')}
          enterKeyHint="search"
        />
        {search && (
          <button
            type="button"
            className="vela-lens__search-clear"
            aria-label={t('learnings.clearSearch')}
            onClick={() => onSearch('')}
          >
            <Cross2Icon aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        ref={rowRef}
        className="vela-lens__chips filter-row"
        role="group"
        aria-label={t('learnings.lens.groupLabel')}
      >
        {chosen.map((chip) => (
          <LensChip key={chip.key} label={chip.label} tone={chip.tone} onToggle={chip.onToggle} active />
        ))}
        {chosen.length > 0 && <span aria-hidden="true" className="vela-lens__rule" />}
        {groups.map((group, i) => (
          <Fragment key={i}>
            {i > 0 && group.length > 0 && <span aria-hidden="true" className="vela-lens__rule" />}
            {group.map((chip) => (
              <LensChip key={chip.key} label={chip.label} tone={chip.tone} onToggle={chip.onToggle} active={false} />
            ))}
          </Fragment>
        ))}
      </div>

      {tags.length > 0 && (
        <div className="vela-lens__tags filter-row">
          <span className="vela-lens__tags-label">{t('learnings.lens.try')}</span>
          {tags.map((tag) => (
            <button key={tag} type="button" className="vela-lens__tag" onClick={() => onSearch(tag)}>
              {tag}
            </button>
          ))}
        </div>
      )}

      <div className="vela-lens__status">
        <span aria-live="polite">
          {total === null ? ' ' : t(archived ? 'learnings.lens.countArchived' : 'learnings.lens.count', { count: total })}
        </span>
        {narrowed && (
          <button type="button" className="vela-text-action" onClick={onClear}>
            {t('learnings.lens.clear')}
          </button>
        )}
      </div>
    </div>
  );
}
