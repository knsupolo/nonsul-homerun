/* 별정원 보드게임방 — 오프라인용 서비스 워커
   - 처음 열 때 앱 파일을 기기에 저장해 두고, 인터넷이 없어도 열려요.
   - 인터넷이 되면 새 버전을 받아 두었다가 다음에 열 때 보여 줘요.
   - 앱 파일을 고치면 아래 VERSION 숫자를 하나 올려 주세요. */
const VERSION = 'bg-v13';
const CORE = ['./', 'index.html', 'omok.js?v=1.1', 'omok-worker.js?v=1.2', 'chess.js?v=1.1', 'chess-ui.js?v=1.0', 'chess-worker.js?v=1.2', 'janggi.js?v=1.0', 'janggi-ui.js?v=1.1', 'janggi-worker.js?v=1.1', 'baduk.js?v=1.0', 'baduk-ui.js?v=1.0', 'baduk-worker.js?v=1.1', 'theme-wood.css?v=1.2', 'theme-wood.js?v=1.1', 'avatars.js?v=1.0', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('bg-') === 0 && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); return r; }).catch(() => caches.match('index.html'))); return; }
  // 게임 파일: 인터넷이 되면 새로 받고, 안 되면 저장해 둔 것으로
  e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req)));
});
