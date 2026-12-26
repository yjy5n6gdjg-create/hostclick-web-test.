"use strict";
const CACHE_PREFIX="hostclick-web:"+new URL(self.registration.scope).pathname+":";
const CACHE=CACHE_PREFIX+"build27-v1";
const ASSETS=["./","./index.html","./style.css","./native.js","./bootstrap.js","./airbnb-mark.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest","./subscription.js","./subscription-en.js","./storekit.js","./cloud.js","./transfer.js","./core.js","./core-en.js","./stats-pdf.js","./stats-pdf-en.js","./app.js","./app-en.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET"||!ASSETS.some(a=>new URL(a,self.registration.scope).href===e.request.url))return;
 e.respondWith(caches.open(CACHE).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request))));
});
