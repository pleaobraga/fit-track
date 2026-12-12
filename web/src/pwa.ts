import type { VitePWAOptions } from 'vite-plugin-pwa';

/**
 * Installable on the computer and opens with no internet, with the copies kept in IndexedDB (as
 * the English App). The service worker keeps the whole site, the sql.js WebAssembly and the fonts
 * on the first visit; a new version waits until every tab of the old one is closed, never in the
 * middle of a visit. The icons are made from the app's own icon source (`assets/icon-src/`).
 */
export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'prompt',
  injectRegister: 'script',
  devOptions: { enabled: false },
  manifest: {
    name: 'fit-track no computador',
    short_name: 'fit-track',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: '#07131A',
    background_color: '#07131A',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{js,css,html,svg,png,ttf,wasm,webmanifest}'],
    // `version.json` always comes from the network: it says which version is on the server.
    globIgnores: ['**/node_modules/**/*', 'version.json'],
    navigateFallback: 'index.html',
    // The meeting point is never answered from the cache.
    navigateFallbackDenylist: [/^\/api\//],
    cleanupOutdatedCaches: true,
  },
};
