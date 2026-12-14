import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Flex } from '@radix-ui/themes';
import GumroadButton from '../design-system/GumroadButton';
import DictateButton from '../design-system/DictateButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import TideScale from '../smart-forms/conversation/TideScale';
import { carerApi } from '../../services/api/carer';
import { useAuthContext } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { markAsked, nudgeDue, shouldAskCarer, snoozeCarer, takeNudge } from '../../utils/carerCheckIn';
import type { MomentSlotProps } from '../dashboard/momentSlot';
import { carerTideOptions } from './carerLevels';
import { colors, radii, spacing } from '../../theme/tokens';

type Offer = 'pending' | 'none' | 'ask' | 'nudge';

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
export default function CarerCheckIn({ active = true, onAvailability }: MomentSlotProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [mode, setMode] = useState<'hidden' | 'ask' | 'nudge'>('hidden');
  // What this visit would offer. Decided without spending anything; the spend
  // (marking "asked", consuming the nudge) happens only once the card is shown.
  const [offer, setOffer] = useState<Offer>('pending');
  const [level, setLevel] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const reportRef = useRef(onAvailability);
  reportRef.current = onAvailability;

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const now = new Date();
        const { checkedInToday, nudge } = await carerApi.list(await getTokenRef.current());
        if (!alive) return;
        // A rough stretch that has ended re-arms the nudge for the next one.
        if (!nudge) takeNudge(false);
        setOffer(nudgeDue(nudge) ? 'nudge' : shouldAskCarer(now, checkedInToday) ? 'ask' : 'none');
      } catch {
        /* the question is optional: on any error, simply don't ask */
        if (alive) setOffer('none');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!active || offer === 'pending') return;
    if (offer === 'ask') markAsked(new Date());
    if (offer === 'nudge') takeNudge(true);
    setMode(offer === 'none' ? 'hidden' : offer);
  }, [active, offer]);

  useEffect(() => {
    if (offer !== 'pending') reportRef.current?.(offer === 'ask' || offer === 'nudge');
  }, [offer]);

  if (!active || mode === 'hidden') return null;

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
          <button type="button" className="vela-text-action" onClick={() => setMode('hidden')}>
            {t('carer.nudge.close')}
          </button>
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
        <>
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
          <DictateButton
            onText={(text) => setNote((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, NOTE_MAX))}
            fieldLabel={t('carer.noteLabel')}
          />
        </>
      )}
      <Flex gap="2" mt="3" wrap="wrap">
        <GumroadButton variant="primary" size="md" onClick={save} disabled={level == null} loading={saving}>
          {t('carer.save')}
        </GumroadButton>
        <button
          type="button"
          className="vela-text-action"
          onClick={() => {
            snoozeCarer(new Date());
            setMode('hidden');
          }}
        >
          {t('carer.notNow')}
        </button>
      </Flex>
    </section>
  );
}
