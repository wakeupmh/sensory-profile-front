import { useTranslation } from 'react-i18next';
import PrintBrandHeader from '../brand/PrintBrandHeader';
import { VelaMark } from '../brand/VelaMark';
import { ABOUT_SECTIONS, type AboutPage, type AboutSection } from '../../types/about';

const TONE: Record<AboutSection, string> = {
  likes: 'var(--color-brand-yellow)',
  calms: 'var(--color-brand-mint)',
  bothers: 'var(--color-brand-salmon)',
  communication: 'var(--color-brand-cyan)',
  helps: 'var(--color-brand-lavender)',
  important: 'var(--color-brand-peach)',
};

const CSS = `
.about-view { max-width: 680px; margin: 0 auto; color: var(--color-ink, #0A0A1A); }
.about-view__hello { display: flex; align-items: center; gap: 14px; margin: 0 0 8px; }
.about-view__avatar { flex: 0 0 auto; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center;
  background: var(--color-brand-cyan, #CDEFF5); font-size: 24px; font-weight: 700; }
.about-view__hello h1 { margin: 0; font-size: clamp(24px, 6vw, 32px); line-height: 1.15; word-break: break-word; }
.about-view__intro { font-size: 17px; line-height: 1.5; margin: 0 0 20px; }
.about-view__grid { display: grid; gap: 12px; grid-template-columns: 1fr; }
@media (min-width: 640px) { .about-view__grid { grid-template-columns: 1fr 1fr; } }
.about-view__card { border: 1px solid var(--color-border-subtle, #ddd); border-radius: 16px; padding: 14px 16px; background: #fff;
  border-top-width: 6px; break-inside: avoid; }
.about-view__card h2 { font-size: 16px; margin: 0 0 8px; }
.about-view__card ul { margin: 0; padding-left: 20px; }
.about-view__card li { font-size: 16px; line-height: 1.45; margin: 2px 0; }
.about-view__footer { display: flex; align-items: center; gap: 8px; margin-top: 18px; font-size: 13px; color: var(--color-ink-muted, #525268); }
@media print {
  .about-view { max-width: none; }
  .about-view__grid { grid-template-columns: 1fr 1fr; }
  .about-view__card { border-color: #bbb; }
  .about-view__footer { display: none; }
}
`;

/** A página pronta: impressa, no celular da professora, ou no link público. */
export default function AboutView({ page }: { page: AboutPage }) {
  const { t, i18n } = useTranslation();
  const { content, childName } = page;
  const filled = ABOUT_SECTIONS.filter((s) => content[s].length > 0);
  const initial = childName.trim().charAt(0).toUpperCase();
  return (
    <article className="about-view" data-testid="about-view">
      <style>{CSS}</style>
      <PrintBrandHeader title={t('about.title')} childName={childName || undefined} />
      <header className="about-view__hello">
        {initial && <span className="about-view__avatar" aria-hidden="true">{initial}</span>}
        <h1>{childName ? t('about.hello', { name: childName }) : t('about.helloNoName')}</h1>
      </header>
      {content.intro && <p className="about-view__intro">{content.intro}</p>}
      {filled.length === 0 && !content.intro ? (
        <p>{t('about.empty')}</p>
      ) : (
        <div className="about-view__grid">
          {filled.map((s) => (
            <section key={s} className="about-view__card" style={{ borderTopColor: TONE[s] }} aria-labelledby={`about-${s}`}>
              <h2 id={`about-${s}`}>{t(`about.sections.${s}`)}</h2>
              <ul>
                {content[s].map((item, i) => <li key={i}>{item}</li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      <footer className="about-view__footer">
        <VelaMark size={18} />
        <span>
          Vela
          {page.updatedAt && ` · ${t('about.updated', { date: new Date(page.updatedAt).toLocaleDateString(i18n.language) })}`}
        </span>
      </footer>
    </article>
  );
}
