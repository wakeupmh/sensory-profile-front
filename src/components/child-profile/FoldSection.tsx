import { useState, type ReactNode } from 'react';

/** Uma parte comprida, dobrada. O conteúdo só é montado (e buscado) quando alguém abre. */
export default function FoldSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const [seen, setSeen] = useState(false);
  return (
    <details className="child-fold" onToggle={(e) => { if (e.currentTarget.open) setSeen(true); }}>
      <summary>
        <span className="child-row__title">{title}</span>
        <span className="child-row__facts">{hint}</span>
      </summary>
      {seen && <div className="child-fold__body">{children}</div>}
    </details>
  );
}
