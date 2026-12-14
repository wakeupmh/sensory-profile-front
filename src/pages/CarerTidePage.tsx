import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertDialog, Box, Flex, IconButton } from '@radix-ui/themes';
import { TrashIcon } from '@radix-ui/react-icons';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import { carerApi, CarerCheckIn } from '../services/api/carer';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { carerTideOptions } from '../components/carer/carerLevels';
import { formatDateTime } from '../utils/date';
import { colors, radii, spacing } from '../theme/tokens';

/**
 * "Como você tem estado": the carer's own tide over the last 30 days.
 * Private: nobody else sees it, and every entry can be deleted.
 */
export default function CarerTidePage() {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const { getToken } = useAuthContext();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const [entries, setEntries] = useState<CarerCheckIn[] | null>(null);
  const [error, setError] = useState(false);
  const labels = carerTideOptions(t);

  const load = useCallback(async () => {
    try {
      const out = await carerApi.list(await getTokenRef.current());
      setEntries(out.entries);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: string) => {
    try {
      await carerApi.remove(await getTokenRef.current(), id);
      setEntries((prev) => (prev ?? []).filter((e) => e.id !== id));
      toast.info(t('carerTide.deleted'));
    } catch {
      toast.error(t('carerTide.deleteError'));
    }
  };

  const oldestFirst = [...(entries ?? [])].reverse();

  return (
    <Box style={{ maxWidth: 640, marginInline: 'auto' }}>
      <GumroadHeading level="display-sm" as="h1">{t('carerTide.title')}</GumroadHeading>
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, margin: `${spacing.xs} 0 ${spacing.lg}` }}>
        {t('carerTide.private')}
      </GumroadText>

      {error ? (
        <GumroadText level="body-md" as="p" role="alert">{t('carerTide.loadError')}</GumroadText>
      ) : entries === null ? (
        <Flex justify="center" py="6"><LoadingSpinner size="medium" /></Flex>
      ) : entries.length === 0 ? (
        <GumroadText level="body-md" as="p">{t('carerTide.empty')}</GumroadText>
      ) : (
        <>
          {/* The tide itself: one mast per check-in, taller when the sea was calmer. */}
          <div
            aria-hidden="true"
            style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 80, padding: spacing.xs, borderBottom: `2px solid ${colors.accent}`, marginBottom: spacing.lg, overflowX: 'auto' }}
          >
            {oldestFirst.map((e) => (
              <span key={e.id} style={{ width: 10, flex: '0 0 10px', height: `${e.level * 20}%`, borderRadius: radii.pill, background: e.level <= 2 ? colors['accent-soft'] : colors.accent }} />
            ))}
          </div>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: spacing.xs }}>
            {entries.map((e) => (
              <li key={e.id} data-testid="carer-entry" style={{ border: `1px solid ${colors['border-subtle']}`, borderRadius: radii.lg, padding: spacing.sm }}>
                <Flex justify="between" align="start" gap="2">
                  <div>
                    <GumroadText level="body-md" as="p" style={{ fontWeight: 600 }}>{labels[e.level - 1]?.label}</GumroadText>
                    <GumroadText level="caption" as="p" style={{ opacity: 0.7 }}>{formatDateTime(e.createdAt, i18n.language)}</GumroadText>
                    {e.note && <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.xxs }}>{e.note}</GumroadText>}
                  </div>
                  <AlertDialog.Root>
                    <AlertDialog.Trigger>
                      <IconButton variant="ghost" size="3" className="quiet-danger" aria-label={t('carerTide.delete')} style={{ minWidth: 44, minHeight: 44 }}>
                        <TrashIcon />
                      </IconButton>
                    </AlertDialog.Trigger>
                    <AlertDialog.Content size="2">
                      <AlertDialog.Title>{t('carerTide.deleteTitle')}</AlertDialog.Title>
                      <Flex gap="3" mt="4" justify="end">
                        <AlertDialog.Cancel>
                          <GumroadButton variant="secondary" size="sm">{t('carerTide.cancel')}</GumroadButton>
                        </AlertDialog.Cancel>
                        <AlertDialog.Action>
                          <GumroadButton variant="danger" size="sm" onClick={() => remove(e.id)}>{t('carerTide.delete')}</GumroadButton>
                        </AlertDialog.Action>
                      </Flex>
                    </AlertDialog.Content>
                  </AlertDialog.Root>
                </Flex>
              </li>
            ))}
          </ul>
        </>
      )}
      <GumroadText level="body-sm" as="p" style={{ marginTop: spacing.lg }}>
        <Link to="/cuidar-de-voce" style={{ color: colors.ink }}>{t('carerTide.selfCareLink')}</Link>
      </GumroadText>
    </Box>
  );
}
