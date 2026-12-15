import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'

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
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/react-router-dom')) {
            return 'react-vendor';
          }
          // @radix-ui/themes e @supabase/* ficam fora daqui de propósito: num
          // chunk único, a landing baixava os componentes de todas as telas e
          // o @supabase/auth-ui do login. Soltos, cada tela leva só o que usa.
          if (id.includes('node_modules/i18next') || id.includes('node_modules/react-i18next')) {
            return 'i18n';
          }
          if (id.includes('node_modules/axios')) {
            return 'axios';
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
