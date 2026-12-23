// Mude a versão a cada publicação para o iPhone baixar os arquivos novos.
const VERSAO = 'academia-v3';
const ARQUIVOS = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'js/app.js', 'js/db.js',
  'js/github.js', 'js/merge.js', 'js/ficha.js', 'js/fichas.js', 'js/ui.js', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO)
  .then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' }))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('academia-') && k !== VERSAO).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return; // API do GitHub passa direto
  e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request)));
});
