import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  esbuild: {
    drop: ['debugger'],
    pure: ['console.log', 'console.debug', 'console.info'],
  },
  plugins: [
    react(),
    VitePWA({
      // injectManifest (em vez do generateSW padrão) porque o service worker
      // agora também lida com notificações push (self.addEventListener em
      // 'push'/'notificationclick', em src/sw.ts) — o generateSW não permite
      // adicionar listeners customizados ao worker que ele gera sozinho.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        name: 'Vela',
        short_name: 'Vela',
        description: 'Direção tranquila para a jornada de cuidado neurodivergente',
        lang: 'pt-BR',
        start_url: '/dashboard',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFEF5',
        theme_color: '#FFFEF5',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Segurar o ícone do app: os gestos do dia a um toque, sem passar pelo Início.
        shortcuts: [
          { name: 'Crise agora', short_name: 'Crise', description: 'Abre a tela para o momento da crise.', url: '/crise', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Registrar agora', short_name: 'Registrar', url: '/logs?quick=1', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Como está o humor', short_name: 'Humor', url: '/logs?quick=mood', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Fechar o dia', short_name: 'Fechar o dia', url: '/atalho/fechar-o-dia', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Passar o turno', short_name: 'Turno', url: '/atalho/turno', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      injectManifest: {
        // Só o app shell (JS/CSS/fontes/ícones do build) — dados de saúde não
        // devem servir de um cache potencialmente desatualizado; a fila
        // offline de registros (useOfflineLogQueue) já cobre a escrita
        // offline de forma explícita e auditável, então chamadas a /api/
        // ficam de fora do cache do service worker deliberadamente (ver o
        // NavigationRoute com denylist em src/sw.ts).
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // Bibliotecas opcionais/pesadas (exportação de PDF e tour inicial),
        // bundles extras de idioma, subconjuntos de fonte não-latinos e chunks
        // de rotas preguiçosas não essenciais ficam fora do precache inicial
        // para reduzir drasticamente o download em 4G. O shell principal, as
        // fontes latinas e o grafo estático de /crise continuam pré-cacheados.
        globIgnores: [
          '**/pdf-lib-*.js',
          '**/pdfjs-*.js',
          '**/pdf.worker*.mjs',
          '**/driver.js-*.js',
          '**/i18n-extra-*.js',
          '**/*cyrillic*.woff2',
          '**/*greek*.woff2',
          '**/*vietnamese*.woff2',
        ],
        manifestTransforms: [
          (entries) => {
            const distAssetsDir = path.resolve(__dirname, 'dist/assets');
            const distIndexHtml = path.resolve(__dirname, 'dist/index.html');
            const keptAssets = new Set<string>();
            const collectStaticDeps = (filename: string) => {
              if (keptAssets.has(filename)) return;
              const full = path.join(distAssetsDir, filename);
              if (!fs.existsSync(full)) return;
              keptAssets.add(filename);
              if (!filename.endsWith('.js')) return;
              const content = fs.readFileSync(full, 'utf8');
              const importRe = /(?:from|import)\s*["']\.\/([^"']+\.(?:js|css))["']/g;
              let match: RegExpExecArray | null;
              while ((match = importRe.exec(content)) !== null) {
                collectStaticDeps(match[1]);
              }
            };
            if (fs.existsSync(distIndexHtml)) {
              const html = fs.readFileSync(distIndexHtml, 'utf8');
              const assetRe = /\/assets\/([^"']+\.(?:js|css))/g;
              let match: RegExpExecArray | null;
              while ((match = assetRe.exec(html)) !== null) {
                collectStaticDeps(match[1]);
              }
            }
            if (fs.existsSync(distAssetsDir)) {
              for (const file of fs.readdirSync(distAssetsDir)) {
                if (/^CrisePage-.*\.js$/.test(file) || /^crise-.*\.css$/.test(file)) {
                  collectStaticDeps(file);
                }
              }
            }
            const manifest = entries.filter((entry) => {
              const url = entry.url.replace(/^\//, '');
              if (!url.startsWith('assets/')) return true;
              if (url.endsWith('.woff2')) return true;
              return keptAssets.has(url.slice('assets/'.length));
            });
            return { manifest };
          },
        ],
      },
    }),
  ],
  // Otimizações de desempenho
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom', '@radix-ui/themes', '@supabase/auth-ui-react', '@supabase/auth-ui-shared'],
    exclude: [],
  },
  build: {
    // Minificação e otimização para produção
    // esbuild (padrão do Vite) em vez de terser. Com `terser` +
    // `drop_console: true` o bundle saía QUEBRADO: a declaração da classe
    // `AIRateLimitError` desaparecia do chunk, mas o nome continuava na lista
    // de exports — e o navegador falhava logo na inicialização do módulo com
    // "Export 'AIRateLimitError' is not defined in module", deixando a página
    // em branco. O app inteiro não subia em produção.
    //
    // Isolado por bisseção: só `drop_console` dispara; sem ele o mesmo terser
    // gera bundle correto. Como o objetivo era remover logs, `esbuild.drop`
    // faz isso corretamente (e mais rápido).
    minify: 'esbuild',
    // Divisão de chunks para melhor carregamento.
    // Usa uma função (não o atalho de objeto) porque o atalho casa pelo
    // especificador exato do import — main.tsx importa 'react-dom/client'
    // (entry point do React 18+), que não bate com o literal 'react-dom',
    // deixando o reconciler do react-dom vazar pro chunk principal.
    // Checar o id resolvido pega qualquer subpath do pacote.
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          const normalized = id.replace(/\\/g, '/');
          // Consolida os ~34 JSONs extras de cada idioma em um único chunk sob
          // demanda por idioma (pt-BR / en-US), evitando dezenas de requisições
          // pequenas no primeiro acesso a uma tela interna no celular.
          const extraLocaleMatch = normalized.match(/\/src\/i18n\/locales\/extra\/.+\.(pt-BR|en-US)\.json$/);
          if (extraLocaleMatch) {
            return `i18n-extra-${extraLocaleMatch[1]}`;
          }
          if (normalized.includes('node_modules/react-dom') || normalized.includes('node_modules/react/') || normalized.includes('node_modules/react-router-dom')) {
            return 'react-vendor';
          }
          // @radix-ui/themes e @supabase/* ficam fora daqui de propósito: num
          // chunk único, a landing baixava os componentes de todas as telas e
          // o @supabase/auth-ui do login. Soltos, cada tela leva só o que usa.
          if (normalized.includes('node_modules/i18next') || normalized.includes('node_modules/react-i18next')) {
            return 'i18n';
          }
          if (normalized.includes('node_modules/axios')) {
            return 'axios';
          }
          // Mantém pdf-lib e pdfjs-dist em chunks dedicados para não inflar
          // chunks compartilhados de formulários e permitir exclusão seletiva
          // do precache do service worker.
          if (normalized.includes('node_modules/pdf-lib')) {
            return 'pdf-lib';
          }
          if (normalized.includes('node_modules/pdfjs-dist')) {
            return 'pdfjs';
          }
        },
      },
    },
  },
  // Configurações de servidor de desenvolvimento
  server: {
    hmr: {
      overlay: true,
    },
    watch: {
      usePolling: false,
    },
  },
})
