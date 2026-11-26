// Network-only: never cache private data.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
 const r=event.request,u=new URL(r.url);
 if(r.method==="GET" && r.mode==="navigate" && u.origin===self.location.origin && (u.pathname==="/admin" || u.pathname.startsWith("/admin/"))) event.respondWith(fetch(r));
});
