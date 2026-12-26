const prefix="hostclick-"+self.registration.scope+"-",version=prefix+"build31-pages-v1";
const files=["./airbnb-mark.svg", "./app-en.js", "./app.js", "./bootstrap.js", "./cloud.js", "./core-en.js", "./core.js", "./icon-192.png", "./icon-512.png", "./index.html", "./manifest.webmanifest", "./native.js", "./stats-pdf-en.js", "./stats-pdf.js", "./storekit.js", "./style.css", "./subscription-en.js", "./subscription.js", "./transfer.js"];
self.addEventListener("install",e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET"||!e.request.url.startsWith(self.registration.scope))return;
 const path="./"+e.request.url.slice(self.registration.scope.length).split("?")[0];
 const file=path==="./"?"./index.html":path;
 if(files.includes(file))e.respondWith(caches.open(version).then(async c=>await c.match(file)||fetch(e.request)))
});
