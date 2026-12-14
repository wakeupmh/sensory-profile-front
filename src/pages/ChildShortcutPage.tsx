import { useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useDomainPage } from '../hooks/useDomainPage';

/** Where each home-screen shortcut lands, for the child last used on this device. */
const TARGETS = { 'fechar-o-dia': 'fechar-o-dia', turno: 'turno' } as const;

/**
 * Home-screen shortcuts cannot know a child id, so they point here and this
 * page forwards to the child the app already remembers (or the first one).
 */
export default function ChildShortcutPage() {
  const { target } = useParams<{ target: string }>();
  const navigate = useNavigate();
  const { children, childrenLoaded, effectiveChildId } = useDomainPage();
  const path = target && target in TARGETS ? TARGETS[target as keyof typeof TARGETS] : null;

  useEffect(() => {
    if (!path || !childrenLoaded) return;
    navigate(effectiveChildId ? `/children/${effectiveChildId}/${path}` : '/children', { replace: true });
  }, [path, childrenLoaded, effectiveChildId, children.length, navigate]);

  if (!path) return <Navigate to="/dashboard" replace />;
  return null;
}
