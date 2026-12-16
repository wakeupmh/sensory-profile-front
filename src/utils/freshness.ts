/**
 * Garante que ninguém fique preso num build antigo.
 *
 * O service worker e o cache do navegador do celular (inclusive o navegador
 * embutido de outros apps) às vezes entregam o JavaScript de um deploy
 * anterior, e a pessoa vê uma tela já corrigida. Aqui comparamos o script
 * principal que está rodando com o que o index.html publicado aponta agora;
 * se forem diferentes, recarregamos uma vez, num momento seguro.
 */

const MAIN_SCRIPT = /\/assets\/index-[\w-]+\.js/;
const RELOADED_KEY = 'vela.freshness.reloadedFor';

/** Telas onde recarregar no meio atrapalharia (crise, formulário, pausa). */
const BUSY_PATHS = [/^\/crise/, /^\/forms\//, /^\/pausa/];

export function runningMainScript(doc: Document = document): string | null {
  const scripts = Array.from(doc.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'));
  for (const s of scripts) {
    const m = MAIN_SCRIPT.exec(s.getAttribute('src') ?? '');
    if (m) return m[0];
  }
  return null;
}

export function publishedMainScript(html: string): string | null {
  return MAIN_SCRIPT.exec(html)?.[0] ?? null;
}

export function isBusyPath(pathname: string): boolean {
  return BUSY_PATHS.some((re) => re.test(pathname));
}

interface CheckOptions {
  /** Ao abrir o app recarregar é seguro; ao voltar de segundo plano, só fora das telas ocupadas. */
  reason: 'load' | 'return';
  fetchHtml?: () => Promise<string>;
  reload?: () => void;
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  pathname?: string;
}

const defaultFetchHtml = async () => {
  // ?v= tira a URL do precache do service worker; no-store tira do cache HTTP.
  const res = await fetch(`/index.html?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.text();
};

/** true quando pediu recarga. Nunca lança: sem rede, segue com o que tem. */
export async function checkForNewBuild({
  reason,
  fetchHtml = defaultFetchHtml,
  reload = () => window.location.reload(),
  storage = sessionStorage,
  pathname = window.location.pathname,
}: CheckOptions): Promise<boolean> {
  const running = runningMainScript();
  if (!running) return false; // dev server: não há build com hash
  let published: string | null;
  try {
    published = publishedMainScript(await fetchHtml());
  } catch {
    return false;
  }
  if (!published || published === running) return false;
  if (reason === 'return' && isBusyPath(pathname)) return false;
  try {
    // Uma vez por build: se o próprio servidor ainda servir o antigo, não entra em laço.
    if (storage.getItem(RELOADED_KEY) === published) return false;
    storage.setItem(RELOADED_KEY, published);
  } catch {
    return false;
  }
  reload();
  return true;
}
