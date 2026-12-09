/* The app shell and same-origin static assets only. External papers are never proxied. */
const CACHE = "y-paper-shell-v3-1";
const CORE = ["/", "/app", "/manifest.webmanifest"];
self.addEventListener("install", event => {event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener("activate", event => {event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("y-paper-shell-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch", event => {
  const request=event.request; const url=new URL(request.url);
  if(request.method!=="GET" || url.origin!==self.location.origin || url.pathname.startsWith("/api/") || url.pathname.endsWith(".pdf"))return;
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();void caches.open(CACHE).then(cache=>cache.put(url.pathname,copy));}return response;}).catch(async()=>await caches.match(url.pathname) || await caches.match("/app") || Response.error()));return;
  }
  if(url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/vendor/") || ["style","script","font","image"].includes(request.destination)){
    event.respondWith(caches.match(request).then(cached=>cached || fetch(request).then(response=>{if(response.ok){const copy=response.clone();void caches.open(CACHE).then(cache=>cache.put(request,copy));}return response;})));
  }
});
