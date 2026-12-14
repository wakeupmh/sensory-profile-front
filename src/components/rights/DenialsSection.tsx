import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import GumroadButton from '../design-system/GumroadButton';
import { GumroadText } from '../design-system/GumroadHeading';
import { colors } from '../../theme/tokens';
import { useAuthContext } from '../../context/AuthContext';
import { useDomainResource } from '../../hooks/useDomainResource';
import { insuranceDenialApi } from '../../services/api';
import type { CreateInsuranceDenialPayload, InsuranceDenial, UpdateInsuranceDenialPayload } from '../../types/rights';
import DenialForm from './DenialForm';
import ComplaintPanel from './ComplaintPanel';
import { DENIAL_STATUS_TONE } from './denialOptions';
import { formatDenialDate } from './rightsContent';

interface DenialsSectionProps {
  childId: string;
  childName: string;
}

type Mode = { kind: 'list' } | { kind: 'new' } | { kind: 'edit'; id: string };

/**
 * Negativas do plano da criança: listar, criar, editar, apagar e gerar a
 * reclamação. Apagar pede confirmação na própria linha.
 */
export default function DenialsSection({ childId, childName }: DenialsSectionProps) {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const denials = useDomainResource<InsuranceDenial[]>(
    (token, signal) => insuranceDenialApi.list(token, childId, signal),
    [childId],
  );

  const [mode, setMode] = useState<Mode>({ kind: 'list' });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [complaintId, setComplaintId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const items = denials.data ?? [];
  const editing = mode.kind === 'edit' ? items.find((d) => d.id === mode.id) ?? null : null;

  const save = async (payload: CreateInsuranceDenialPayload) => {
    const token = await getToken();
    if (mode.kind === 'edit') {
      // PATCH não aceita childId: manda só os campos editáveis.
      const fields: UpdateInsuranceDenialPayload = {
        deniedOn: payload.deniedOn,
        item: payload.item,
        insurer: payload.insurer,
        protocol: payload.protocol,
        reason: payload.reason,
        status: payload.status,
        notes: payload.notes,
      };
      await insuranceDenialApi.update(token, mode.id, fields);
    } else {
      await insuranceDenialApi.create(token, payload);
    }
    setMode({ kind: 'list' });
    setNotice(t('rights.denials.saved'));
    denials.reload();
  };

  const remove = async (id: string) => {
    try {
      const token = await getToken();
      await insuranceDenialApi.remove(token, id);
      setConfirmId(null);
      setNotice(t('rights.denials.deleted'));
      denials.reload();
    } catch {
      setNotice(t('rights.denials.deleteError'));
    }
  };

  return (
    <section className="rights-card" aria-labelledby="rights-denials-title">
      <h2 id="rights-denials-title" className="rights-card__title">{t('rights.denials.title')}</h2>
      <GumroadText level="body-sm" as="p" color={colors.ink}>{t('rights.denials.subtitle')}</GumroadText>

      {mode.kind === 'list' && (
        <div className="denials__toolbar">
          <GumroadButton variant="primary" size="sm" onClick={() => setMode({ kind: 'new' })}>
            {t('rights.denials.newButton')}
          </GumroadButton>
          <span className="msg-card__hint">{t('rights.denials.newHint')}</span>
        </div>
      )}

      <div role="status" aria-live="polite">
        {notice && <p className="denials__notice">{notice}</p>}
      </div>

      {(mode.kind === 'new' || (mode.kind === 'edit' && editing)) && (
        <DenialForm
          key={mode.kind === 'edit' ? mode.id : 'new'}
          childId={childId}
          initial={editing}
          onSubmit={save}
          onCancel={() => setMode({ kind: 'list' })}
        />
      )}

      {denials.loading && denials.data === null && <p className="denials__empty">{t('rights.denials.loading')}</p>}
      {denials.error && <p className="denials__empty">{t('rights.denials.loadError')}</p>}

      {denials.data !== null && items.length === 0 && mode.kind === 'list' && (
        <p className="denials__empty">{t('rights.denials.empty')}</p>
      )}

      <ul className="denials__list">
        {items.map((d) => (
          <li key={d.id} className="denial-row">
            <div className="denial-row__head">
              <span className="denial-row__item">{d.item}</span>
              <span className="denial-row__status" style={{ background: DENIAL_STATUS_TONE[d.status] }}>
                {t(`rights.denials.status.${d.status}`)}
              </span>
            </div>
            <dl className="denial-row__facts">
              <div>
                <dt>{t('rights.denials.form.deniedOn')}</dt>
                <dd>{formatDenialDate(d.deniedOn, i18n.language)}</dd>
              </div>
              {d.insurer && (
                <div>
                  <dt>{t('rights.denials.form.insurer')}</dt>
                  <dd>{d.insurer}</dd>
                </div>
              )}
              {d.protocol && (
                <div>
                  <dt>{t('rights.denials.form.protocol')}</dt>
                  <dd>{d.protocol}</dd>
                </div>
              )}
              {d.reason && (
                <div>
                  <dt>{t('rights.denials.form.reason')}</dt>
                  <dd>{d.reason}</dd>
                </div>
              )}
              {d.notes && (
                <div>
                  <dt>{t('rights.denials.form.notes')}</dt>
                  <dd>{d.notes}</dd>
                </div>
              )}
            </dl>

            {confirmId === d.id ? (
              <div className="denial-row__confirm">
                <p>{t('rights.denials.deleteConfirm')}</p>
                <div className="denial-form__actions">
                  <GumroadButton variant="danger" size="sm" onClick={() => remove(d.id)}>
                    {t('rights.denials.deleteYes')}
                  </GumroadButton>
                  <GumroadButton variant="secondary" size="sm" onClick={() => setConfirmId(null)}>
                    {t('rights.denials.deleteNo')}
                  </GumroadButton>
                </div>
              </div>
            ) : (
              <div className="denial-row__actions">
                <GumroadButton variant="secondary" size="sm" onClick={() => setMode({ kind: 'edit', id: d.id })} aria-label={t('rights.denials.editAria', { item: d.item })}>
                  {t('rights.denials.edit')}
                </GumroadButton>
                <GumroadButton variant="ghost" size="sm" onClick={() => setConfirmId(d.id)} aria-label={t('rights.denials.deleteAria', { item: d.item })}>
                  {t('rights.denials.delete')}
                </GumroadButton>
                <GumroadButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setComplaintId(complaintId === d.id ? null : d.id)}
                  aria-expanded={complaintId === d.id}
                  aria-label={t('rights.denials.complaintAria', { item: d.item })}
                >
                  {t('rights.denials.complaint')}
                </GumroadButton>
                <span className="msg-card__hint">{t('rights.denials.complaintHint')}</span>
              </div>
            )}

            {complaintId === d.id && <ComplaintPanel denial={d} childName={childName} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
