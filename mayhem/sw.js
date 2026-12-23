// Keeps the show running if the wifi drops.
const V='mayhem-a2e300c844',F=["./","index.html","style.css","data.js","lines.js","scene.js","voice.js","app.js","pictures.bin","voice.bin","img/tinsel.webp","fonts/courier-prime.woff2","fonts/graduate.woff2","fonts/knewave.woff2","fonts/outfit.woff2","fonts/reenie-beanie.woff2"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('mayhem-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
