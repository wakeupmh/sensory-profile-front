import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertDialog, Box, Flex } from '@radix-ui/themes';
import { useTranslation } from 'react-i18next';
import { ChatBubbleIcon, ExclamationTriangleIcon, HeartFilledIcon, HeartIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons';
import { useAuthContext } from '../../context/AuthContext';
import type { GoalComment, GoalCommentsClient } from '../../types/goalComments';
import { colors, fonts, radii, spacing } from '../../theme/tokens';
import GumroadCard from '../design-system/GumroadCard';
import DictateButton from '../design-system/DictateButton';
import GumroadButton from '../design-system/GumroadButton';
import GumroadHeading, { GumroadText } from '../design-system/GumroadHeading';
import LoadingSpinner from '../LoadingSpinner';
import QuietTag from '../domain/QuietTag';
import { formatDateTime, formatShortDate } from '../../utils/date';

const MAX = 4000;

const textareaStyle: React.CSSProperties = {
  width: '100%',
  minHeight: '88px',
  padding: '10px 12px',
  border: `1.5px solid ${colors['ink-muted']}`,
  borderRadius: radii.md,
  fontFamily: fonts.body,
  fontSize: '15px',
  color: colors.ink,
  backgroundColor: colors.surface,
  resize: 'vertical',
  boxSizing: 'border-box',
};

const touch: React.CSSProperties = { minHeight: '44px' };

export interface GoalNotesEntryOption {
  id: string;
  recordedAt: string;
}

interface GoalNotesThreadProps {
  client: GoalCommentsClient;
  /** Progress entries a note can point at; the select is hidden when empty. */
  entries?: GoalNotesEntryOption[];
}

/**
 * The conversation on one goal: oldest first, so it reads like a thread.
 * The same component serves the family (GoalDetailPage) and a shared
 * professional (SharedChildDetailPage) — only the client differs.
 */
const GoalNotesThread: React.FC<GoalNotesThreadProps> = ({ client, entries = [] }) => {
  const { t, i18n } = useTranslation();
  const { getToken } = useAuthContext();
  const [comments, setComments] = useState<GoalComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [content, setContent] = useState('');
  const [entryId, setEntryId] = useState('');
  const [sending, setSending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const entryDate = useMemo(() => new Map(entries.map((e) => [e.id, e.recordedAt])), [entries]);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const token = await getToken();
      const list = await client.list(token);
      setComments([...list].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [client, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text) return;
    setSending(true);
    setActionError(null);
    try {
      const token = await getToken();
      const created = await client.create(token, { content: text, progressEntryId: entryId || null });
      setComments((prev) => [...prev, created]);
      setContent('');
      setEntryId('');
    } catch {
      setActionError(t('goalNotes.saveError'));
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    const text = editContent.trim();
    if (!text) return;
    setBusyId(id);
    setActionError(null);
    try {
      const token = await getToken();
      const updated = await client.update(token, id, text);
      setComments((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setEditingId(null);
    } catch {
      setActionError(t('goalNotes.updateError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      const token = await getToken();
      await client.remove(token, id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setActionError(t('goalNotes.removeError'));
    } finally {
      setBusyId(null);
    }
  };

  /** Optimistic: flips at once, and puts the note back as it was if the server refuses. */
  const handleThank = async (c: GoalComment) => {
    const next = !c.thankedByMe;
    const applyThanks = (thankedByMe: boolean, thanksCount: number) =>
      setComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, thankedByMe, thanksCount } : x)));
    applyThanks(next, Math.max(0, c.thanksCount + (next ? 1 : -1)));
    setActionError(null);
    try {
      const token = await getToken();
      await client.setThanked(token, c.id, next);
    } catch {
      applyThanks(c.thankedByMe, c.thanksCount);
      setActionError(t('goalNotes.thankError'));
    }
  };

  const specialtyLabel = (s: string | null) =>
    s ? (i18n.exists(`careTeam.roles.${s}`) ? t(`careTeam.roles.${s}`) : s) : null;

  return (
    <Box>
      <Flex align="center" gap="2" mb="1">
        <ChatBubbleIcon aria-hidden="true" />
        <GumroadHeading level="title-md" as="h2">{t('goalNotes.title')}</GumroadHeading>
      </Flex>
      <GumroadText level="body-sm" as="p" style={{ color: colors['ink-muted'], marginBottom: spacing.md }}>
        {t('goalNotes.subtitle')}
      </GumroadText>

      {loading ? (
        <LoadingSpinner size="medium" text={t('goalNotes.loading')} />
      ) : loadError ? (
        <Flex role="alert" align="center" gap="3" wrap="wrap" mb="3">
          <ExclamationTriangleIcon aria-hidden="true" />
          <GumroadText level="body-sm" as="span">{t('goalNotes.loadError')}</GumroadText>
          <GumroadButton variant="secondary" size="sm" onClick={load} style={touch}>{t('goalNotes.retry')}</GumroadButton>
        </Flex>
      ) : comments.length === 0 ? (
        <GumroadText level="body-sm" as="p" style={{ opacity: 0.7, fontStyle: 'italic', marginBottom: spacing.md }}>
          {t('goalNotes.empty')}
        </GumroadText>
      ) : (
        <ol aria-label={t('goalNotes.title')} style={{ listStyle: 'none', margin: `0 0 ${spacing.md}`, padding: 0, display: 'flex', flexDirection: 'column', gap: spacing.sm }}>
          {comments.map((c) => {
            const specialty = c.authorRole === 'professional' ? specialtyLabel(c.authorSpecialty) : null;
            const linkedDate = c.progressEntryId ? entryDate.get(c.progressEntryId) : undefined;
            return (
              <li key={c.id}>
                <GumroadCard color="white" className="vela-paper" shadow="sm" padding="md">
                  <Flex align="center" gap="2" wrap="wrap" mb="1">
                    <GumroadText level="body-sm" as="span" style={{ fontWeight: 700 }}>
                      {c.isMine
                        ? t('goalNotes.you')
                        : c.authorName ?? (c.authorRole === 'family' ? t('goalNotes.roleFamily') : t('goalNotes.unknownAuthor'))}
                    </GumroadText>
                    {(c.authorName || c.isMine || c.authorRole !== 'family') && <QuietTag tone={c.authorRole === 'professional' ? 'lavender' : 'peach'}>
                      {c.authorRole === 'professional' ? t('goalNotes.roleProfessional') : t('goalNotes.roleFamily')}
                      {specialty ? ` · ${specialty}` : ''}
                    </QuietTag>}
                  </Flex>
                  {c.progressEntryId && (
                    <GumroadText level="caption" as="p" style={{ color: colors['ink-muted'], marginBottom: '4px' }}>
                      {t('goalNotes.aboutEntry', { date: linkedDate ? formatShortDate(linkedDate, i18n.language) : '—' })}
                    </GumroadText>
                  )}
                  {editingId === c.id ? (
                    <Flex direction="column" gap="2">
                      <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value.slice(0, MAX))}
                        aria-label={t('goalNotes.editLabel')}
                        maxLength={MAX}
                        style={textareaStyle}
                      />
                      <DictateButton
                        onText={(text) => setEditContent((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, MAX))}
                        fieldLabel={t('goalNotes.editLabel')}
                      />
                      <Flex gap="2">
                        <GumroadButton variant="primary" size="sm" style={touch} disabled={busyId === c.id || !editContent.trim()} onClick={() => handleSaveEdit(c.id)}>
                          {busyId === c.id ? t('goalNotes.saving') : t('goalNotes.save')}
                        </GumroadButton>
                        <GumroadButton variant="secondary" size="sm" style={touch} onClick={() => setEditingId(null)}>
                          {t('goalNotes.cancel')}
                        </GumroadButton>
                      </Flex>
                    </Flex>
                  ) : (
                    <GumroadText level="body-sm" as="p" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{c.content}</GumroadText>
                  )}
                  <Flex justify="between" align="center" gap="2" wrap="wrap" mt="1">
                    <Flex align="center" gap="2" wrap="wrap">
                      <GumroadText level="caption" as="span" style={{ opacity: 0.6 }}>
                        {formatDateTime(c.createdAt, i18n.language)}
                        {c.edited ? ` · ${t('goalNotes.edited')}` : ''}
                      </GumroadText>
                      {!c.isMine && (
                        <button
                          type="button"
                          className="vela-text-action"
                          aria-pressed={c.thankedByMe}
                          aria-label={t('goalNotes.thank')}
                          onClick={() => handleThank(c)}
                          style={{ ...touch, minWidth: '44px', display: 'inline-flex', alignItems: 'center', gap: 4, color: c.thankedByMe ? colors.ink : colors['ink-muted'] }}
                        >
                          {c.thankedByMe ? (
                            <HeartFilledIcon aria-hidden="true" style={{ color: colors['brand-salmon'] }} />
                          ) : (
                            <HeartIcon aria-hidden="true" />
                          )}{' '}
                          {c.thankedByMe ? t('goalNotes.thankedByMe') : t('goalNotes.thank')}
                        </button>
                      )}
                      {c.thanksCount > 0 && (
                        <GumroadText level="caption" as="span" style={{ color: colors['ink-muted'] }}>
                          {t('goalNotes.thanked', { count: c.thanksCount })}
                        </GumroadText>
                      )}
                    </Flex>
                    {c.isMine && editingId !== c.id && (
                      <Flex gap="1">
                        <button
                          type="button"
                          className="vela-text-action"
                          style={{ ...touch, minWidth: '44px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          onClick={() => {
                            setEditingId(c.id);
                            setEditContent(c.content);
                          }}
                        >
                          <Pencil1Icon aria-hidden="true" /> {t('goalNotes.edit')}
                        </button>
                        <AlertDialog.Root>
                          <AlertDialog.Trigger>
                            <button
                              type="button"
                              className="vela-text-action"
                              disabled={busyId === c.id}
                              style={{ ...touch, minWidth: '44px', display: 'inline-flex', alignItems: 'center', gap: 4, color: colors.error }}
                            >
                              <TrashIcon aria-hidden="true" /> {t('goalNotes.delete')}
                            </button>
                          </AlertDialog.Trigger>
                          <AlertDialog.Content size="2">
                            <AlertDialog.Title>{t('goalNotes.deleteTitle')}</AlertDialog.Title>
                            <AlertDialog.Description size="2">{t('goalNotes.deleteBody')}</AlertDialog.Description>
                            <Flex gap="3" mt="4" justify="end">
                              <AlertDialog.Cancel>
                                <GumroadButton variant="secondary" size="sm">{t('goalNotes.cancel')}</GumroadButton>
                              </AlertDialog.Cancel>
                              <AlertDialog.Action>
                                <GumroadButton variant="danger" size="sm" onClick={() => handleDelete(c.id)}>
                                  {t('goalNotes.delete')}
                                </GumroadButton>
                              </AlertDialog.Action>
                            </Flex>
                          </AlertDialog.Content>
                        </AlertDialog.Root>
                      </Flex>
                    )}
                  </Flex>
                </GumroadCard>
              </li>
            );
          })}
        </ol>
      )}

      {actionError && (
        <Flex role="alert" align="center" gap="2" mb="2" style={{ color: colors.error }}>
          <ExclamationTriangleIcon aria-hidden="true" />
          <GumroadText level="body-sm" as="span">{actionError}</GumroadText>
        </Flex>
      )}

      {!loadError && (
        <form onSubmit={handleSend}>
          <Flex direction="column" gap="2">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value.slice(0, MAX))}
              placeholder={t('goalNotes.placeholder')}
              aria-label={t('goalNotes.composerLabel')}
              maxLength={MAX}
              style={textareaStyle}
            />
            <DictateButton
              onText={(text) => setContent((prev) => (prev ? `${prev.trimEnd()} ${text.trim()}` : text.trim()).slice(0, MAX))}
              fieldLabel={t('goalNotes.composerLabel')}
            />
            <Flex justify="between" align="center" gap="2" wrap="wrap">
              {entries.length > 0 ? (
                <select
                  value={entryId}
                  aria-label={t('goalNotes.linkEntry')}
                  onChange={(e) => setEntryId(e.target.value)}
                  style={{ ...touch, padding: '0 10px', border: `1.5px solid ${colors['ink-muted']}`, borderRadius: radii.md, fontFamily: fonts.body, fontSize: '14px', background: colors.surface, color: colors.ink }}
                >
                  <option value="">{t('goalNotes.linkEntry')}</option>
                  {entries.map((e) => (
                    <option key={e.id} value={e.id}>{formatShortDate(e.recordedAt, i18n.language)}</option>
                  ))}
                </select>
              ) : (
                <span />
              )}
              <GumroadButton variant="primary" size="md" type="submit" style={touch} disabled={sending || !content.trim()}>
                {sending ? t('goalNotes.sending') : t('goalNotes.send')}
              </GumroadButton>
            </Flex>
          </Flex>
        </form>
      )}
    </Box>
  );
};

export default GoalNotesThread;
