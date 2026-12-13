import { useEffect, useState } from 'react';
import { Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { DownloadIcon } from '@radix-ui/react-icons';
import { spacing } from '../../theme/tokens';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function isIos(userAgent: string = navigator.userAgent): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

/** Unobtrusive "install Vela" card: native prompt where supported, instructions on iOS, hidden when already installed. */
export default function InstallAppCard() {
  const { t } = useTranslation();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;
  const ios = isIos();
  if (!deferred && !ios) return null;

  const handleInstall = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === 'accepted') setInstalled(true);
  };

  return (
    <section className="vs-calm-card" style={{ marginTop: spacing.lg }} aria-label={t('settings.install.title')}>
      <GumroadHeading level="title-md" as="h2" style={{ marginBottom: spacing.xs }}>
        {t('settings.install.title')}
      </GumroadHeading>
      <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, marginBottom: spacing.md }}>
        {ios && !deferred ? t('settings.install.iosInstructions') : t('settings.install.description')}
      </GumroadText>
      {deferred ? (
        <Flex>
          <GumroadButton variant="secondary" size="md" onClick={handleInstall}>
            <DownloadIcon />
            {t('settings.install.button')}
          </GumroadButton>
        </Flex>
      ) : null}
    </section>
  );
}
