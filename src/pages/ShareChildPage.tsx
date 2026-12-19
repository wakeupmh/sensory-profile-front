import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { useToast } from '../context/ToastContext';
import { ArrowLeftIcon, ExclamationTriangleIcon, PersonIcon } from '@radix-ui/react-icons';
import { professionalApi, childSharesApi, childApi } from '../services/api';
import { useAuthContext } from '../context/AuthContext';
import type { Professional } from '../types/professionals';
import type { ChildShareScope } from '../types/childSharing';
import { CHILD_SHARE_SCOPES } from '../types/childSharing';
import { borders, colors, spacing, radii } from '../theme/tokens';
import GumroadCard from '../components/design-system/GumroadCard';
import GumroadButton from '../components/design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../components/design-system/GumroadHeading';
import LoadingSpinner from '../components/LoadingSpinner';
import ScopePill from '../components/child-profile/ScopePill';
import ConfirmRevokeDialog from '../components/sharing/ConfirmRevokeDialog';
import SectionHint from '../components/hints/SectionHint';

export default function ShareChildPage() {
  const { childId } = useParams<{ childId: string }>();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { getToken } = useAuthContext();

  const [childName, setChildName] = useState<string>('');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [scopesByProfessional, setScopesByProfessional] = useState<Record<string, ChildShareScope[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!childId) return;
    try {
      setLoading(true);
      setError(null);
      const token = await getToken();
      const [pros, shares, child] = await Promise.all([
        professionalApi.list(token),
        childSharesApi.list(token, childId),
        childApi.get(childId, token).catch(() => null),
      ]);
      setProfessionals(pros);
      setChildName(child?.name ?? '');
      const map: Record<string, ChildShareScope[]> = {};
      for (const s of shares) map[s.professionalId] = s.scopes;
      setScopesByProfessional(map);
    } catch {
      setError(t('p2Share.child.loadError'));
    } finally {
      setLoading(false);
    }
  }, [childId, getToken, t]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Desligar o último escopo revoga todo o acesso: pede a mesma confirmação de "Revogar tudo".
  const [pendingLastScope, setPendingLastScope] = useState<{ professionalId: string; name: string } | null>(null);

  const toggleScope = async (professionalId: string, scope: ChildShareScope, name: string) => {
    if (!childId || busyId) return;
    const current = scopesByProfessional[professionalId] ?? [];
    const next = current.includes(scope) ? current.filter((s) => s !== scope) : [...current, scope];
    if (next.length === 0) {
      setPendingLastScope({ professionalId, name });
      return;
    }
    setBusyId(professionalId);
    try {
      const token = await getToken();
      await childSharesApi.grant(token, childId, { professionalId, scopes: next });
      setScopesByProfessional((prev) => ({ ...prev, [professionalId]: next }));
    } catch {
      // Toast: o estado `error` esconderia a lista de profissionais inteira
      toast.error(t('p2Share.child.updateError'));
    } finally {
      setBusyId(null);
    }
  };

  const revokeAll = async (professionalId: string) => {
    if (!childId || busyId) return;
    setBusyId(professionalId);
    try {
      const token = await getToken();
      await childSharesApi.revoke(token, childId, professionalId);
      setScopesByProfessional((prev) => ({ ...prev, [professionalId]: [] }));
    } catch {
      toast.error(t('p2Share.child.revokeError'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Box style={{ maxWidth: '720px', margin: '0 auto' }}>
      <Box style={{ marginBottom: spacing.md }}>
        <GumroadButton variant="secondary" size="sm" onClick={() => navigate(childId ? `/children/${childId}` : '/children')}>
          <ArrowLeftIcon aria-hidden="true" /> {t('p2Share.back')}
        </GumroadButton>
      </Box>

      <Box style={{ marginBottom: spacing.lg }}>
        <GumroadHeading level="display-sm" as="h1" style={{ marginBottom: spacing.xs }}>
          {t('p2Share.child.title', { name: childName || t('p2Share.child.fallbackName') })}
        </GumroadHeading>
        <GumroadText level="body-sm" as="p" color={colors.ink} style={{ opacity: 0.7 }}>
          {t('p2Share.child.subtitle')}
        </GumroadText>
      </Box>
      <SectionHint id="share">{t('hints.share')}</SectionHint>

      {loading ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <LoadingSpinner size="large" text={t('p2Share.loading')} />
        </GumroadCard>
      ) : error ? (
        <GumroadCard role="alert" color="white" className="vela-alert" shadow="md" padding="lg">
          <Flex align="center" gap="3" wrap="wrap">
            <ExclamationTriangleIcon aria-hidden="true" />
            <GumroadText level="body-md" as="p">{error}</GumroadText>
            <GumroadButton variant="secondary" size="sm" onClick={fetchAll}>{t('p2Share.retry')}</GumroadButton>
          </Flex>
        </GumroadCard>
      ) : professionals.length === 0 ? (
        <GumroadCard color="cream" shadow="md" padding="xl" style={{ textAlign: 'center' }}>
          <Flex direction="column" align="center" gap="4">
            <GumroadText level="body-sm" as="p" style={{ opacity: 0.75 }}>
              {t('p2Share.child.noPros')}
            </GumroadText>
            <GumroadButton variant="primary" size="md" asChild>
              <Link to="/professionals/new" style={{ textDecoration: 'none' }}>{t('p2Share.child.addPro')}</Link>
            </GumroadButton>
          </Flex>
        </GumroadCard>
      ) : (
        <Flex direction="column" gap="3">
          {professionals.map((pro) => {
            const scopes = scopesByProfessional[pro.id] ?? [];
            const hasAccess = scopes.length > 0;
            return (
              <GumroadCard key={pro.id} color={hasAccess ? 'white' : 'cream'} shadow="md" padding="md">
                <Flex justify="between" align="start" gap="3" wrap="wrap" mb="2">
                  <Flex align="center" gap="2" style={{ minWidth: 0 }}>
                    <Box
                      aria-hidden="true"
                      style={{
                        width: 36, height: 36, borderRadius: radii.full,
                        backgroundColor: colors['surface-cream'], border: borders.default,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}
                    >
                      <PersonIcon />
                    </Box>
                    <Flex direction="column" gap="1" style={{ minWidth: 0 }}>
                      <GumroadText level="body-sm" as="span" style={{ fontWeight: 700 }}>{pro.name}</GumroadText>
                      {pro.profession && (
                        <GumroadText level="caption" as="span" style={{ opacity: 0.65 }}>{pro.profession}</GumroadText>
                      )}
                    </Flex>
                    <span className="vela-status" data-tone={pro.status === 'accepted' ? 'ok' : 'wait'}><span className="vela-dot" aria-hidden="true" />
                      {pro.status === 'accepted' ? t('p2Share.accepted') : t('p2Share.pending')}
                    </span>
                  </Flex>
                  {hasAccess && (
                    <ConfirmRevokeDialog
                      who={pro.name}
                      what={t('confirmRevoke.childData', { name: childName || t('confirmRevoke.childFallback') })}
                      onConfirm={() => revokeAll(pro.id)}
                      trigger={
                        <GumroadButton variant="ghost" className="quiet-danger" size="sm" disabled={busyId === pro.id} aria-label={t('p2Share.child.revokeAllAria', { name: pro.name })}>
                          {t('p2Share.child.revokeAll')}
                        </GumroadButton>
                      }
                    />
                  )}
                </Flex>

                <Flex gap="2" wrap="wrap" style={{
                  paddingTop: spacing.xs,
                  borderTop: borders.hairline,
                  opacity: busyId === pro.id ? 0.6 : 1,
                }}>
                  {CHILD_SHARE_SCOPES.map((scope) => (
                    <ScopePill
                      key={scope}
                      label={t(`p2Share.scope.${scope}`)}
                      active={scopes.includes(scope)}
                      onClick={() => toggleScope(pro.id, scope, pro.name)}
                      disabled={busyId === pro.id}
                    />
                  ))}
                </Flex>
              </GumroadCard>
            );
          })}
        </Flex>
      )}
      {pendingLastScope && (
        <ConfirmRevokeDialog
          open
          onOpenChange={(o) => { if (!o) setPendingLastScope(null); }}
          who={pendingLastScope.name}
          what={t('confirmRevoke.childData', { name: childName || t('confirmRevoke.childFallback') })}
          onConfirm={() => revokeAll(pendingLastScope.professionalId)}
        />
      )}
    </Box>
  );
}
