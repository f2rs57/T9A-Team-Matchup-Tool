const VERSION='0.14.1-beta-prod-demos2', ASSET_VERSION='0.10.38', CACHE='t9a-shell-v0.14.1-beta-prod-demos2';
const VERSIONED=['style.css','i18n.js','features014.js','demo.js','app.js','pairing.css','pairing.js','pairing-engine.js','favicon.svg','apple-touch-icon.png','tmt-logo.webp','gatti-logo.png','gatti-approved.png','favicon.png'].map(f=>'./'+f+'?v='+(['style.css','i18n.js','features014.js','pairing.css','app.js','pairing.js','pairing-engine.js','demo.js'].includes(f)?VERSION:(['favicon.svg','apple-touch-icon.png','tmt-logo.webp','favicon.png'].includes(f)?'0.14.0-r3':ASSET_VERSION)));
const FILES=['./index.html',...VERSIONED,'./favicon.ico','./favicon.ico?v=0.14.0-r3','./t9a-banner.png',...['global','balanced','high'].map(x=>'./emblems/strategy-'+x+'.webp?v='+ASSET_VERSION),...['BH','DL','DE','DH','EOS','HE','ID','KOE','OK','ONG','SA','SE','UD','VC','VS','WDG'].map(x=>'./emblems/'+x+'.webp?v='+ASSET_VERSION)];
const URLS=new Set(FILES.map(f=>new URL(f,self.location.href).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.location.href),{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('t9a-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return;}
 if(URLS.has(e.request.url))e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});
