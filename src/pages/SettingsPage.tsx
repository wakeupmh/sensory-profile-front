import { useState, useEffect, useCallback, useRef } from 'react';
import { Box, Flex, Switch } from '@radix-ui/themes';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExclamationTriangleIcon, EnvelopeClosedIcon, BellIcon, GlobeIcon, DownloadIcon } from '@radix-ui/react-icons';
import { notificationApi, accountApi } from '../services/api';
import type { NotificationPreferences } from '../types/notifications';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getExplicitLanguageOverride,
  setExplicitLanguageOverride,
  type SupportedLanguage,
} from '../i18n';
import {
  getCurrentPushSubscription,
  getPushPermissionState,
  subscribeToPush,
  unsubscribeFromPush,
  type PushPermissionState,
} from '../services/pushNotifications';
import { borders, colors, radii, spacing } from '../theme/tokens';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import AppearanceSettingsCard from '../components/settings/AppearanceSettingsCard';
import DeleteAccountModal from '../components/settings/DeleteAccountModal';
import InstallAppCard from '../components/settings/InstallAppCard';
import CalendarFeedCard from '../components/settings/CalendarFeedCard';

const LANGUAGE_OPTIONS: { value: SupportedLanguage; labelKey: string }[] = [
  { value: 'pt-BR', labelKey: 'settings.language.ptBR' },
  { value: 'en-US', labelKey: 'settings.language.enUS' },
];

export default function SettingsPage() {
  const { t } = useTranslation();
  const { getToken } = useAuthContext();
  const toast = useToast();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;

  const [langOverride, setLangOverride] = useState<SupportedLanguage | 'auto'>(
    () => getExplicitLanguageOverride() ?? 'auto',
  );
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [pushPermission, setPushPermission] = useState<PushPermissionState>('unsupported');
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  // null = still checking; false = server has no VAPID keys (push disabled) → hide the section.
  const [pushServerEnabled, setPushServerEnabled] = useState<boolean | null>(null);

  const fetchPreferences = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await getTokenRef.current();
      const data = await notificationApi.getPreferences(token);
      setPreferences(data);
    } catch {
      setError(t('settings.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchPreferences();
  }, [fetchPreferences]);

  const handleToggle = async (checked: boolean) => {
    if (!preferences) return;
    const previous = preferences;
    setPreferences({ ...preferences, reminderEmailsEnabled: checked });
    setSaving(true);
    try {
      const token = await getTokenRef.current();
      const updated = await notificationApi.updatePreferences(token, { reminderEmailsEnabled: checked });
      setPreferences(updated);
      toast.success(checked ? t('settings.emailReminders.enabledToast') : t('settings.emailReminders.disabledToast'));
    } catch {
      setPreferences(previous);
      toast.error(t('settings.emailReminders.saveErrorToast'));
    } finally {
      setSaving(false);
    }
  };

  const refreshPushState = useCallback(async () => {
    const permission = getPushPermissionState();
    setPushPermission(permission);
    if (permission === 'granted') {
      const subscription = await getCurrentPushSubscription();
      setPushSubscribed(subscription !== null);
    } else {
      setPushSubscribed(false);
    }
  }, []);

  useEffect(() => {
    refreshPushState();
  }, [refreshPushState]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getTokenRef.current();
        const key = await notificationApi.getPushPublicKey(token);
        if (!cancelled) setPushServerEnabled(key !== null);
      } catch {
        if (!cancelled) setPushServerEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePushToggle = async (checked: boolean) => {
    setPushBusy(true);
    try {
      const token = await getTokenRef.current();
      if (checked) {
        await subscribeToPush(token);
        toast.success(t('settings.push.enabledToast'));
      } else {
        await unsubscribeFromPush(token);
        toast.success(t('settings.push.disabledToast'));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('settings.push.errorToast'));
    } finally {
      await refreshPushState();
      setPushBusy(false);
    }
  };

  const handleExportAll = async () => {
    setExporting(true);
    try {
      const token = await getTokenRef.current();
      const { downloadUrl } = await accountApi.exportAll(token);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
      toast.success(t('p2Settings.exportReadyTitle'), t('p2Settings.exportReadyDesc'));
    } catch {
      toast.error(t('p2Settings.exportError'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box style={{ maxWidth: '640px', margin: '0 auto' }}>
      <Box mb="6">
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('settings.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']}>
          {t('settings.subtitle')}
        </GumroadText>
      </Box>

      <AppearanceSettingsCard />

      <section className="vs-calm-card" style={{ marginBottom: spacing.lg }}>
        <Flex align="center" gap="2" mb="1">
          <GlobeIcon />
          <GumroadHeading level="title-md" as="h2">{t('settings.language.title')}</GumroadHeading>
        </Flex>
        <GumroadText level="body-sm" as="p" color={colors['ink-muted']} style={{ marginBottom: spacing.md }}>
          {t('settings.language.description')}
        </GumroadText>
        <Flex gap="2" wrap="wrap" role="group" aria-label={t('settings.language.groupLabel')}>
          <GumroadButton
            variant={langOverride === 'auto' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setLangOverride('auto');
              setExplicitLanguageOverride('auto');
            }}
            aria-pressed={langOverride === 'auto'}
            style={{ borderRadius: radii.pill }}
          >
            {t('settings.language.auto', { defaultValue: 'Idioma do navegador' })}
          </GumroadButton>
          {LANGUAGE_OPTIONS.map((opt) => (
            <GumroadButton
              key={opt.value}
              variant={langOverride === opt.value ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setLangOverride(opt.value);
                setExplicitLanguageOverride(opt.value);
              }}
              aria-pressed={langOverride === opt.value}
              style={{ borderRadius: radii.pill }}
            >
              {t(opt.labelKey)}
            </GumroadButton>
          ))}
        </Flex>
      </section>

      {loading ? (
        <Flex justify="center" py="6"><LoadingSpinner size="medium" text={t('settings.loading')} /></Flex>
      ) : error ? (
        <section role="alert" className="vs-calm-card vs-calm-card--cream">
          <Flex align="center" gap="2" wrap="wrap">
            <ExclamationTriangleIcon />
            <GumroadText level="body-md" as="p">{error}</GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={fetchPreferences}>
              {t('p2Settings.retry')}
            </GumroadButton>
          </Flex>
        </section>
      ) : preferences ? (
        <section className="vs-calm-card">
          <Flex align="center" gap="2" mb="3">
            <EnvelopeClosedIcon />
            <GumroadHeading level="title-md" as="h2">{t('settings.emailReminders.title')}</GumroadHeading>
          </Flex>
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
            {t('settings.emailReminders.description')}
          </GumroadText>

          <Flex align="center" justify="between" gap="3" style={{
            padding: spacing.sm,
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.canvas,
          }}>
            <Box>
              <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
                {t('settings.emailReminders.toggleLabel')}
              </GumroadText>
              {preferences.email ? (
                <GumroadText level="caption" as="p" style={{ opacity: 0.6 }}>
                  {t('settings.emailReminders.sentTo', { email: preferences.email })}
                </GumroadText>
              ) : (
                <GumroadText level="caption" as="p" style={{ opacity: 0.6 }}>
                  {t('settings.emailReminders.emailUnknown')}
                </GumroadText>
              )}
            </Box>
            <Switch
              checked={preferences.reminderEmailsEnabled}
              onCheckedChange={handleToggle}
              disabled={saving}
              color="cyan"
              aria-label={t('settings.emailReminders.toggleLabel')}
            />
          </Flex>
        </section>
      ) : null}

      <section className="vs-calm-card" style={{ marginTop: spacing.lg }}>
        <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>{t('carerTide.title')}</GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
          {t('carerTide.settingsDescription')}
        </GumroadText>
        <GumroadButton variant="secondary" size="md" asChild>
          <Link to="/settings/como-voce-esta" style={{ textDecoration: 'none' }}>{t('carerTide.open')}</Link>
        </GumroadButton>
      </section>

      {pushServerEnabled ? (
      <section className="vs-calm-card" style={{ marginTop: spacing.lg }}>
        <Flex align="center" gap="2" mb="3">
          <BellIcon />
          <GumroadHeading level="title-md" as="h2">{t('settings.push.title')}</GumroadHeading>
        </Flex>
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
          {t('settings.push.description')}
        </GumroadText>

        {pushPermission === 'unsupported' ? (
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.6 }}>
            {t('settings.push.unsupported')}
          </GumroadText>
        ) : pushPermission === 'denied' ? (
          <GumroadText level="body-sm" as="p" style={{ opacity: 0.6 }}>
            {t('settings.push.denied')}
          </GumroadText>
        ) : (
          <Flex align="center" justify="between" gap="3" style={{
            padding: spacing.sm,
            border: borders.default,
            borderRadius: radii.md,
            backgroundColor: colors.canvas,
          }}>
            <GumroadText level="body-sm" as="p" style={{ fontWeight: 600 }}>
              {t('settings.push.toggleLabel')}
            </GumroadText>
            <Switch
              checked={pushSubscribed}
              onCheckedChange={handlePushToggle}
              disabled={pushBusy}
              color="cyan"
              aria-label={t('settings.push.toggleLabel')}
            />
          </Flex>
        )}
      </section>
      ) : null}

      <CalendarFeedCard />

      <InstallAppCard />

      <section className="vs-calm-card" style={{ marginTop: spacing.lg }}>
        <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>
          {t('p2Settings.privacy.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
          {t('p2Settings.privacy.description')}
        </GumroadText>
        <GumroadButton variant="secondary" size="md" onClick={handleExportAll} disabled={exporting}>
          <DownloadIcon />
          {exporting ? t('p2Settings.privacy.exporting') : t('p2Settings.privacy.export')}
        </GumroadButton>
        <Flex gap="4" wrap="wrap" mt="3">
          <Link to="/privacidade" style={{ color: colors.ink, fontSize: '14px' }}>{t('p2Settings.privacy.policy')}</Link>
          <Link to="/termos" style={{ color: colors.ink, fontSize: '14px' }}>{t('p2Settings.privacy.terms')}</Link>
        </Flex>
      </section>

      <section
        className="vs-calm-card"
        style={{ marginTop: spacing.lg, border: `1px solid ${colors.error}` }}
      >
        <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>
          {t('p2Settings.danger.title')}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
          {t('p2Settings.danger.description')}
        </GumroadText>
        <GumroadButton
          variant="secondary"
          size="md"
          onClick={() => setDeleteModalOpen(true)}
          style={{ borderColor: colors.error, color: colors.error }}
        >
          {t('p2Settings.danger.button')}
        </GumroadButton>
      </section>

      <DeleteAccountModal open={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} />
    </Box>
  );
}
