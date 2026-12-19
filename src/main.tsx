import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "@radix-ui/themes/styles.css";
import "./i18n";
import { AuthProvider } from "./context/AuthContext.tsx";
import { DelegationProvider } from "./context/DelegationContext.tsx";
import { ThemeProvider } from "./context/ThemeContext.tsx";
import { ToastProvider } from "./context/ToastContext.tsx";
import { initErrorTracking } from "./lib/errorTracking";
import { checkForNewBuild, runningMainScript } from "./utils/freshness";
import { applyComfort } from "./utils/comfort";
import "./styles/comfort.css";
import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces/soft.css';
import { installRipple } from './lib/ripple';
import { installIosViewport } from "./lib/iosViewport";

initErrorTracking();
// Conforto (cores, silêncio, linguagem literal) vale desde o primeiro desenho.
applyComfort();
// Teclado, áreas seguras e zoom no iPhone (ver lib/iosViewport).
installIosViewport();
installRipple();

if ('serviceWorker' in navigator) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.update().catch(() => {}));
    }
  });
}

// Build antigo vindo de cache (service worker ou navegador): recarrega uma vez.
void checkForNewBuild({ reason: 'load' });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void checkForNewBuild({ reason: 'return' });
});

// Chunk com hash antigo substituído por um deploy: recarrega uma vez por build
// para buscar o index.html e os chunks novos, evitando erro fatal em abas abertas.
const PRELOAD_RELOAD_KEY = 'vela.preloadError.reloadedFor';
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const guardValue = runningMainScript() ?? '1';
  try {
    if (sessionStorage.getItem(PRELOAD_RELOAD_KEY) === guardValue) return;
    sessionStorage.setItem(PRELOAD_RELOAD_KEY, guardValue);
  } catch {
    return;
  }
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <AuthProvider>
      <DelegationProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </DelegationProvider>
    </AuthProvider>
  </ThemeProvider>
);
