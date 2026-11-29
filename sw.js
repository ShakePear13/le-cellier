const C="cellier-v12", OCR="cellier-ocr-1";
const F=["./","index.html","logic.js","journal.js","etiquette.js","ajout.js","photo.js","recettes.js","fiche.js","script-google.txt","app.js","style.css","fflate.js","manifest.webmanifest","cellier.xlsx","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C&&n!==OCR).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Réseau d'abord (cave à jour), copie locale si pas d'internet.
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url); if(e.request.method!=="GET"||u.origin!==location.origin)return;
  u.search="";
  // Moteur de lecture (volumineux, ne change pas) : copie locale d'abord.
  if(u.pathname.includes("/ocr/")){e.respondWith((async()=>{const c=await caches.open(OCR),hit=await c.match(u.href);if(hit)return hit;
    const r=await fetch(u.href);if(r.ok)await c.put(u.href,r.clone());return r})());return}
  e.respondWith((async()=>{
    const c=await caches.open(C), ctl=new AbortController(), t=setTimeout(()=>ctl.abort(),4000);
    try{const r=await fetch(u.href,{cache:"no-cache",signal:ctl.signal}); if(!r.ok)throw 0; await c.put(u.href,r.clone()); return r}
    catch{return (await c.match(u.href))||(e.request.mode==="navigate"&&await c.match("index.html"))||Response.error()}
    finally{clearTimeout(t)}
  })());
});
