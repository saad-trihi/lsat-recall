/* LSAT Recall service worker: makes the site installable and speeds up loading.
   Pages and scripts always check the network first, so updates show up straight away.
   The cache is only a fallback when the connection drops. Data requests (Firebase) are never touched. */
const CACHE="lsat-recall-v1";
const SHELL=["index.html","icon-192.png","icon-512.png","manifest.webmanifest"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
const sameOrigin=u=>u.origin===self.location.origin;
const firebaseLib=u=>u.hostname==="www.gstatic.com"&&u.pathname.indexOf("/firebasejs/")===0;
const fontHost=u=>u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com";
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(!(sameOrigin(u)||firebaseLib(u)||fontHost(u)))return;
  if(sameOrigin(u)&&/\.(html|js|json|webmanifest)$|\/$/.test(u.pathname)){
    e.respondWith(fetch(r,{cache:"no-cache"}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c));}return res;}).catch(()=>caches.match(r).then(m=>m||(r.mode==="navigate"?caches.match("index.html"):Response.error()))));
    return;
  }
  e.respondWith(caches.match(r).then(m=>{const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque")){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c));}return res;}).catch(()=>m);return m||net;}));
});
