/* 별정원 동계 올림픽 — 오프라인용 서비스 워커
   - 처음 열 때 앱 파일을 기기에 저장해 두고, 인터넷이 없어도 열려요.
   - 앱 파일을 고치면 아래 VERSION 숫자를 하나 올려 주세요. (다른 앱 저장분은 안 지워요) */
const VERSION = 'wo-v7';
const CORE = ['./', 'index.html', 'events.js?v=1.0', 'play.js?v=1.5', 'rank.js?v=1.0', 'friends.js?v=1.0', '../board-games/avatars.js?v=1.0', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wo-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(VERSION).then(c => c.put('index.html', cp)); return r; }).catch(() => caches.match('index.html'))); return; }
  e.respondWith(fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req)));
});
