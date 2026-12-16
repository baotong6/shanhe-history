import {CACHE_VERSION,SHELL,publicCacheKey} from './src/pwa-resources.js';

const scope=self.registration.scope;
const prefix='chronoatlas-'+encodeURIComponent(new URL(scope).pathname)+'-';
const cacheName=prefix+CACHE_VERSION;

self.addEventListener('install',event=>{
  // Installation prepares the main atlas, profile page, corpus index and
  // public data. Unvisited volumes are loaded and cached individually later.
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(SHELL.map(file=>new Request(new URL(file,scope),{cache:'reload'})));
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message',event=>{
  if(event.data?.type==='CHRONOATLAS_ACTIVATE_UPDATE')event.waitUntil(self.skipWaiting());
});

async function indicateFallback(event){
  const id=event.clientId||event.resultingClientId;
  if(!id)return;
  try {
    const client=await self.clients.get(id);
    client?.postMessage({type:'CHRONOATLAS_CACHED_CONTENT'});
  } catch { /* Notification is optional; the cached content is still usable. */ }
}

async function networkFirst(event,key){
  let cache;
  try {cache=await caches.open(cacheName);} catch {}
  let response;
  try {
    // Revalidate all public resources against the live deployment. A
    // service-worker version bump is NOT required to publish new history.
    response=await fetch(event.request,{cache:'no-store'});
    if(response.ok){
      // A quota/storage failure must not break an otherwise valid page.
      try { if(cache&&new URL(response.url||key).origin===new URL(scope).origin)await cache.put(key,response.clone()); } catch {}
      return response;
    }
    // A genuine removal (404/410, etc.) is not replaced by stale data.
    if(response.status<500){
      try {await cache?.delete(key);}catch{}
      return response;
    }
  } catch {}
  const stored=await cache?.match(key);
  if(stored){ await indicateFallback(event);return stored; }
  if(event.request.mode==='navigate'){
    const offline=await cache?.match(new URL('offline.html',scope).href);
    if(offline)return offline;
  }
  return response??Response.error();
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const key=publicCacheKey(request.url,scope);
  if(!key)return;
  event.respondWith(networkFirst(event,key));
});
