/* 반짝 별 정원 — 오프라인용 서비스 워커
   - 처음 열 때 앱 파일을 기기에 저장해 두고, 다음부터는 인터넷이 없어도 저장해 둔 파일로 열어요.
   - 인터넷이 되면 새 버전을 받아 저장해 두었다가 다음에 열 때 보여 줘요.
   - 앱 파일을 고치면 아래 VERSION 숫자를 하나 올려 주세요. */
const VERSION='sg-public-v4';   // 12/31 앱 여는 비밀번호(선택)
const CORE=['./','index.html','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  /* 글꼴(구글 폰트)은 한 번 받으면 저장해 두고 계속 써요 */
  if(/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)){
    e.respondWith(caches.open(VERSION+'-font').then(c=>c.match(req).then(hit=>hit||fetch(req).then(r=>{c.put(req,r.clone());return r}).catch(()=>hit))));return}
  if(url.origin!==location.origin)return;
  /* 앱 화면: 인터넷이 되면 새로 받고, 안 되면 저장해 둔 것으로 */
  if(req.mode==='navigate'){
    e.respondWith(fetch(req).then(r=>{const cp=r.clone();caches.open(VERSION).then(c=>c.put('index.html',cp));return r}).catch(()=>caches.match('index.html')));return}
  e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{if(r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp))}return r})));
});
