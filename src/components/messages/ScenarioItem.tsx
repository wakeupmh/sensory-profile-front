import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors } from '../../theme/tokens';
import MessageCard from './MessageCard';
import CallScriptPanel, { type SaveDenialInput } from './CallScriptPanel';
import type { RenderedCallScript } from './callScripts';

interface ScenarioItemProps {
  title: string;
  body: string;
  call?: RenderedCallScript;
  onSaveDenial?: (input: SaveDenialInput) => Promise<void>;
}

/** Uma situação da lista: título que abre a mensagem e, se houver, o roteiro de ligação. */
export default function ScenarioItem({ title, body, call, onSaveDenial }: ScenarioItemProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'message' | 'call'>('message');
  const panelId = useId();

  return (
    <Flex direction="column" gap="3" className="scenario-item">
      <div className="scenario-item__head">
        <GumroadText level="body-md" as="p" color={colors.ink} style={{ fontWeight: 600 }}>
          {title}
        </GumroadText>
        <GumroadButton
          variant="secondary"
          size="sm"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${open ? t('messages.card.close') : t('messages.card.open')}: ${title}`}
        >
          {open ? t('messages.card.close') : t('messages.card.open')}
        </GumroadButton>
      </div>

      {open && (
        <div id={panelId} className="scenario-item__panel">
          {call ? (
            <>
              <div role="tablist" aria-label={t('messages.page.tabsLabel')} className="scenario-item__tabs">
                <button
                  type="button"
                  role="tab"
                  id={`${panelId}-tab-message`}
                  aria-selected={tab === 'message'}
                  aria-controls={`${panelId}-message`}
                  className="scenario-item__tab"
                  onClick={() => setTab('message')}
                >
                  {t('messages.tabs.message')}
                </button>
                <button
                  type="button"
                  role="tab"
                  id={`${panelId}-tab-call`}
                  aria-selected={tab === 'call'}
                  aria-controls={`${panelId}-call`}
                  className="scenario-item__tab"
                  onClick={() => setTab('call')}
                >
                  {t('messages.tabs.call')}
                </button>
              </div>
              {tab === 'message' ? (
                <div role="tabpanel" id={`${panelId}-message`} aria-labelledby={`${panelId}-tab-message`}>
                  <MessageCard title={title} source={body} />
                </div>
              ) : (
                <div role="tabpanel" id={`${panelId}-call`} aria-labelledby={`${panelId}-tab-call`}>
                  <CallScriptPanel script={call} onSaveDenial={onSaveDenial} />
                </div>
              )}
            </>
          ) : (
            <MessageCard title={title} source={body} />
          )}
        </div>
      )}
    </Flex>
  );
}
