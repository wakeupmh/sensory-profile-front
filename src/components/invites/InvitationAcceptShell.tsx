import { CSSProperties, FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { useAuthContext } from '../../context/AuthContext';
import GumroadButton from '../design-system/GumroadButton';
import GumroadInput from '../design-system/GumroadInput';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import { colors, spacing } from '../../theme/tokens';
import { VelaLogo } from '../brand/VelaMark';
import VelaLoader from '../brand/VelaLoader';
import Lighthouse from '../brand/Lighthouse';
import { SKIES, STARS, waveSvg } from '../smart-forms/conversation/SkyVoyage';
import { dayPart } from '../smart-forms/conversation/companion';

export interface InvitationAcceptShellProps<TSuccess> {
  icon: ReactNode;
  title: string;
  description?: string;
  tokenLabel: string;
  tokenPlaceholder: string;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel?: string;
  errors: {
    empty: string;
    invalid: string;
    generic: string;
  };
  onAccept: (cleanedToken: string, authToken: string | null) => Promise<TSuccess>;
  renderSuccess: (data: TSuccess) => ReactNode;
}

export function InvitationAcceptShell<TSuccess>({
  icon,
  title,
  description,
  tokenLabel,
  tokenPlaceholder,
  submitLabel,
  submittingLabel,
  cancelLabel,
  errors,
  onAccept,
  renderSuccess,
}: InvitationAcceptShellProps<TSuccess>) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();

  const [tokenInput, setTokenInput] = useState(searchParams.get('token') ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<TSuccess | null>(null);
  const [autoSubmitted, setAutoSubmitted] = useState(false);

  const submit = async (rawToken: string) => {
    const cleaned = rawToken.trim();
    if (!cleaned) {
      setError(errors.empty);
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const authToken = await getToken();
      const result = await onAccept(cleaned, authToken);
      setSuccess(result);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 400) setError(errors.invalid);
      else setError(errors.generic);
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    const urlToken = searchParams.get('token');
    if (urlToken && !autoSubmitted && !success && !error) {
      setAutoSubmitted(true);
      submit(urlToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(tokenInput);
  };

  const part = useMemo(() => dayPart(new Date()), []);
  const sky = SKIES[part];
  // Dusk and night skies are dark: words that sit on the sky turn white.
  const onSky = part === 'night' || part === 'dusk' ? '#FFFFFF' : colors.ink;
  const card: CSSProperties = {
    background: colors.surface,
    border: '1px solid rgba(10,10,26,0.08)',
    borderRadius: 20,
    boxShadow: '0 10px 30px rgba(10,10,26,0.10)',
    padding: spacing.xl,
  };

  return (
    <Box
      data-testid="invitation-sky"
      data-daypart={part}
      style={{ position: 'relative', minHeight: '100dvh', overflow: 'hidden', background: sky.sky, padding: `${spacing.xl} ${spacing.md} 22vh` }}
    >
      {part === 'night' &&
        STARS.map(([x, y], i) => (
          <span key={i} aria-hidden="true" className="vs-star" style={{ position: 'absolute', left: `${x}%`, top: `${y * 0.6}%`, width: 3, height: 3, borderRadius: '50%', background: '#FFF', animationDelay: `${(i % 5) * 0.6}s` }} />
        ))}
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '16vh', background: sky.sea }}>
        <div className="vs-wave" style={{ position: 'absolute', left: 0, right: 0, top: -7, height: 8, backgroundImage: waveSvg(sky.sea), backgroundRepeat: 'repeat-x' }} />
      </div>

      <Box style={{ position: 'relative', maxWidth: 540, margin: '0 auto' }}>
        <Flex justify="center" mb="5">
          <span
            style={{
              display: 'inline-flex',
              padding: '6px 14px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.85)',
              '--color-ink': '#0A0A1A',
              '--color-card-surface': '#FFFFFF',
            } as CSSProperties}
          >
            <VelaLogo size={26} />
          </span>
        </Flex>

        {success ? (
          <>
            <h1 className="sr-only">{title}</h1>
            {renderSuccess(success)}
          </>
        ) : (
          <>
            <Flex align="center" justify="center" gap="2" mb="3" style={{ color: onSky, textAlign: 'center' }}>
              {icon}
              <GumroadHeading level="display-sm" as="h1" color={onSky}>
                {title}
              </GumroadHeading>
            </Flex>
            {description && (
              <GumroadText level="body-md" as="p" color={onSky} style={{ opacity: 0.85, marginBottom: spacing.lg, textAlign: 'center' }}>
                {description}
              </GumroadText>
            )}

            <form onSubmit={handleSubmit} style={card}>
              <Flex direction="column" gap="4">
                {submitting && <VelaLoader size={36} text={submittingLabel} />}
                {error && !submitting && (
                  <Flex role="alert" direction="column" align="center" gap="2" style={{ textAlign: 'center' }}>
                    <Lighthouse size={64} />
                    <GumroadText level="body-md" as="span" color={colors.ink}>
                      {error}
                    </GumroadText>
                  </Flex>
                )}
                <GumroadInput
                  label={tokenLabel}
                  placeholder={tokenPlaceholder}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  required
                />
                <GumroadButton variant="primary" size="md" type="submit" disabled={submitting} style={{ width: '100%', minHeight: 52 }}>
                  {submitting ? submittingLabel : submitLabel}
                </GumroadButton>
                {cancelLabel && (
                  <Flex justify="center">
                    <button type="button" className="vela-text-action" onClick={() => navigate('/dashboard')}>
                      {cancelLabel}
                    </button>
                  </Flex>
                )}
              </Flex>
            </form>
          </>
        )}
      </Box>
    </Box>
  );
}
