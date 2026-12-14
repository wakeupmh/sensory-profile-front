import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import TideScale from '../smart-forms/conversation/TideScale';
import { carerApi } from '../../services/api/carer';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { markAsked, shouldAskCarer, snoozeCarer, takeNudge } from '../../utils/carerCheckIn';
import { carerTideOptions } from './carerLevels';
import { colors, radii, spacing } from '../../theme/tokens';

const NOTE_MAX = 280;

const cardStyle: React.CSSProperties = {
  border: `1px solid ${colors['border-subtle']}`,
  borderRadius: radii.xl,
  padding: spacing.md,
  marginBottom: spacing.lg,
  background: colors.surface,
};

/**
 * "E você, como está hoje?" on Home. Asked at most once a day, and rested
 * for a few days after "agora não". Private to the carer. When the recent
 * tide has been rough, a kind word and a link to the self-care page, once.
 */
export default function CarerCheckIn() {
  const { t } = useTranslation();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [mode, setMode] = useState<'hidden' | 'ask' | 'nudge'>('hidden');
  const [level, setLevel] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const now = new Date();
        const { checkedInToday, nudge } = await carerApi.list(await getTokenRef.current());
        if (!alive) return;
        if (takeNudge(nudge)) setMode('nudge');
        else if (shouldAskCarer(now, checkedInToday)) {
          markAsked(now);
          setMode('ask');
        }
      } catch {
        /* the question is optional: on any error, simply don't ask */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (mode === 'hidden') return null;

  if (mode === 'nudge') {
    return (
      <section style={cardStyle} aria-label={t('carer.nudge.label')} data-testid="carer-nudge">
        <GumroadText level="body-md" as="p" style={{ marginBottom: spacing.sm }}>
          {t('carer.nudge.text')}
        </GumroadText>
        <Flex gap="2" wrap="wrap">
          <GumroadButton variant="secondary" size="md" asChild>
            <Link to="/cuidar-de-voce" style={{ textDecoration: 'none' }}>{t('carer.nudge.link')}</Link>
          </GumroadButton>
          <GumroadButton variant="ghost" size="md" onClick={() => setMode('hidden')}>
            {t('carer.nudge.close')}
          </GumroadButton>
        </Flex>
      </section>
    );
  }

  const save = async () => {
    if (level == null || saving) return;
    setSaving(true);
    try {
      const token = await getTokenRef.current();
      await carerApi.create(token, { level, note: note.trim() || null });
      toast.success(t('carer.saved'));
      // A rough stretch? Meet it now, kindly, instead of next visit.
      const { nudge } = await carerApi.list(token).catch(() => ({ nudge: false }));
      setMode(takeNudge(nudge) ? 'nudge' : 'hidden');
    } catch {
      toast.error(t('carer.saveError'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section style={cardStyle} aria-label={t('carer.question')} data-testid="carer-checkin">
      <GumroadHeading level="title-sm" as="h2">
        {t('carer.question')}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, margin: `${spacing.xxs} 0 ${spacing.sm}` }}>
        {t('carer.private')}
      </GumroadText>
      <TideScale
        options={carerTideOptions(t)}
        value={level ? String(level) : null}
        questionLabel={t('carer.question')}
        hint={t('carer.hint')}
        waves="calming"
        reselectable
        onAnswer={(v) => setLevel(Number(v))}
      />
      {level != null && (
        <label style={{ display: 'block', marginTop: spacing.sm }}>
          <GumroadText level="body-sm" as="span">{t('carer.noteLabel')}</GumroadText>
          <textarea
            value={note}
            maxLength={NOTE_MAX}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            style={{ width: '100%', marginTop: spacing.xxs, borderRadius: radii.md, padding: spacing.xs, font: 'inherit' }}
          />
        </label>
      )}
      <Flex gap="2" mt="3" wrap="wrap">
        <GumroadButton variant="primary" size="md" onClick={save} disabled={level == null} loading={saving}>
          {t('carer.save')}
        </GumroadButton>
        <GumroadButton
          variant="ghost"
          size="md"
          onClick={() => {
            snoozeCarer(new Date());
            setMode('hidden');
          }}
        >
          {t('carer.notNow')}
        </GumroadButton>
      </Flex>
    </section>
  );
}
