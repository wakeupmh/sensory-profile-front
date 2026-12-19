import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { useSearchParams } from 'react-router-dom';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing } from '../theme/tokens';
import GoalsPage from './GoalsPage';
import LearningsPage from './LearningsPage';
import DevelopmentPage from './DevelopmentPage';

const TABS = ['metas', 'aprendizados', 'desenvolvimento'] as const;
type TabId = (typeof TABS)[number];

const isTab = (value: string | null): value is TabId => value !== null && (TABS as readonly string[]).includes(value);

/**
 * Metas, aprendizados e desenvolvimento juntos. Cada aba é a página já
 * existente, em modo `embedded` (sem o próprio h1), e só a aba ativa é
 * renderizada. A aba fica em ?aba=, para o link voltar à mesma parte.
 */
export default function EvolucaoPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('aba');
  const active: TabId = isTab(raw) ? raw : 'metas';
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const select = (id: TabId, focus = false) => {
    if (id !== active) {
      const next = new URLSearchParams(searchParams);
      next.set('aba', id);
      setSearchParams(next, { replace: true });
    }
    if (focus) tabRefs.current[id]?.focus();
  };

  const onKeyDown = (id: TabId, event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(id);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    select(TABS[nextIndex], true);
  };

  return (
    <Box>
      <Flex direction="column" mb="5" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('evolucao.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('evolucao.subtitle')}
        </GumroadText>
      </Flex>

      <div
        role="tablist"
        aria-label={t('evolucao.tabsLabel')}
        style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '999px', background: colors['accent-soft'], marginBottom: spacing.lg, overflowX: 'auto' }}
      >
        {TABS.map((id) => {
          const selected = id === active;
          return (
            <button
              key={id}
              ref={(el) => {
                tabRefs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`evolucao-tab-${id}`}
              aria-selected={selected}
              aria-controls={`evolucao-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(id)}
              onKeyDown={(event) => onKeyDown(id, event)}
              style={{
                flex: '1 0 auto',
                minHeight: '44px',
                padding: '0 16px',
                border: 'none',
                borderRadius: '999px',
                background: selected ? colors.surface : 'transparent',
                color: selected ? colors.ink : colors['accent-soft-ink'],
                fontWeight: selected ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {t(`evolucao.tabs.${id}`)}
            </button>
          );
        })}
      </div>

      {TABS.map((id) => {
        const selected = id === active;
        return (
          <div
            key={id}
            role="tabpanel"
            id={`evolucao-panel-${id}`}
            aria-labelledby={`evolucao-tab-${id}`}
            hidden={!selected}
            tabIndex={0}
          >
            {selected && id === 'metas' && <GoalsPage embedded />}
            {selected && id === 'aprendizados' && <LearningsPage embedded />}
            {selected && id === 'desenvolvimento' && <DevelopmentPage embedded />}
          </div>
        );
      })}
    </Box>
  );
}
