import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Box, Flex } from '@radix-ui/themes';
import { useDomainPage } from '../hooks/useDomainPage';
import { useMessageSource } from '../components/messages/useMessageSource';
import { insuranceDenialApi } from '../services/api';
import { ChildSelector } from '../components/domain/ChildSelector';
import { NoChildrenPage } from '../components/domain/NoChildrenPrompt';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import { colors, spacing } from '../theme/tokens';
import { DomainListSkeleton } from '../components/skeletons/PageSkeletons';
import { DESTINATIONS, scenariosFor } from '../components/messages/scenarios';
import { renderTemplate } from '../components/messages/template';
import {
  buildMessageValues,
  localIsoDate,
  toTemplateValues,
  type MessageFormatters,
} from '../components/messages/messageValues';
import { renderCallScript, type RawCallScript } from '../components/messages/callScripts';
import ScenarioItem from '../components/messages/ScenarioItem';
import { formatShortDate } from '../utils/date';
import '../styles/messages.css';

export default function MessagesPage() {
  const { t, i18n } = useTranslation();
  const {
    children,
    childrenLoaded,
    childrenError,
    selectedChildId,
    setSelectedChildId,
    effectiveChildId,
    getTokenRef,
  } = useDomainPage();

  const child = children.find((c) => c.id === effectiveChildId) ?? null;
  const source = useMessageSource(effectiveChildId, child);

  const values = useMemo(() => {
    const fmt: MessageFormatters = {
      ageYears: (count) => t('messages.fill.ageYears', { count }),
      medsLine: (list) => t('messages.fill.medsLine', { list }),
      diagnosesLine: (list) => t('messages.fill.diagnosesLine', { list }),
      lastCrisisLine: (date) => t('messages.fill.lastCrisisLine', { date }),
      schoolName: (name) => t('messages.fill.schoolName', { name }),
      triggersLine: (text) => t('messages.fill.triggersLine', { text }),
      calmingLine: (text) => t('messages.fill.calmingLine', { text }),
      formatDate: (iso) => formatShortDate(iso, i18n.language),
    };
    if (!source.data) return null;
    return buildMessageValues(source.data, fmt);
  }, [source.data, t, i18n.language]);

  if (childrenLoaded && !childrenError && children.length === 0) {
    return <NoChildrenPage title={t('messages.page.title')} subtitle={t('messages.page.subtitle')} />;
  }

  const templateValues = values ? toTemplateValues(values) : {};
  const beforeHangUp = t('messages.calls.common.beforeHangUp', { returnObjects: true }) as string[];

  const saveDenial = async ({ protocol, item }: { protocol: string; item: string }) => {
    const token = await getTokenRef.current();
    await insuranceDenialApi.create(token, {
      childId: effectiveChildId,
      deniedOn: localIsoDate(),
      item,
      protocol: protocol || null,
      status: 'open',
    });
  };

  return (
    <Box>
      <Flex direction="column" mb="6" gap="2">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('messages.page.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('messages.page.subtitle')}
        </GumroadText>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('messages.page.intro')}
        </GumroadText>
      </Flex>

      <ChildSelector
        children={children}
        selectedChildId={selectedChildId}
        onChange={setSelectedChildId}
        loading={!childrenLoaded}
      />

      {source.partial && (
        <GumroadText level="body-sm" as="p" color={colors.ink} role="status">
          {t('messages.page.loadError')}
        </GumroadText>
      )}

      {!childrenLoaded || (source.loading && !values) ? (
        <DomainListSkeleton />
      ) : (
        <Flex direction="column" gap="6" className="messages-page">
          {DESTINATIONS.map((destination) => {
            const items = scenariosFor(destination);
            return (
              <section key={destination} className="messages-page__group" aria-labelledby={`dest-${destination}`}>
                <h2 id={`dest-${destination}`} className="messages-page__group-title">
                  {t(`messages.destinations.${destination}`)}
                </h2>
                <Flex direction="column" gap="3">
                  {items.map((scenario) => {
                    const title = t(`messages.items.${scenario.id}.title`);
                    const body = renderTemplate(t(`messages.items.${scenario.id}.body`), templateValues);
                    let call;
                    if (scenario.call) {
                      const raw = t(`messages.calls.${scenario.call}`, { returnObjects: true }) as RawCallScript;
                      call = renderCallScript(raw, beforeHangUp, templateValues);
                    }
                    return (
                      <ScenarioItem
                        key={scenario.id}
                        title={title}
                        body={body}
                        call={call}
                        onSaveDenial={destination === 'health' ? saveDenial : undefined}
                      />
                    );
                  })}
                </Flex>
              </section>
            );
          })}
        </Flex>
      )}
    </Box>
  );
}
