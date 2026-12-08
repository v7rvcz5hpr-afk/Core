const CACHE_NAME="core-pwa-v6-cloud-sync";
const APP_SHELL=["/","/manifest.webmanifest","/icon.svg","/premium.css","/core-assets/profile.css?v=core-profile-readable-20261207","/core-assets/profile.js?v=core-profile-20261207","/core-assets/core-refinement.css?v=core-readable-20261208","/core-assets/core-cloud-sync.js?v=1","/legacy-module-route-map.json","/core-assets/core-training-model.js","/core-assets/core-native-journeys.js?v=1","/core-assets/core-native-training-suite.js?v=1","/core-assets/core-native-journeys.css?v=2","/core-assets/core-native-forge-program.json","/core-assets/core-native-sillage-plan.json"];
const APP_SHELL_PATHS=new Set(APP_SHELL.map(asset=>new URL(asset,self.location.origin).pathname));
const LEGACY_MAP_URL="/legacy-module-route-map.json";

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await cache.addAll(APP_SHELL);
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("core-pwa-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
async function legacyMap(){
 const cache=await caches.open(CACHE_NAME);
 const cached=await cache.match(LEGACY_MAP_URL);
 if(cached)return cached.json();
 const response=await fetch(LEGACY_MAP_URL,{cache:"no-cache"});
 if(!response.ok)throw new Error("Legacy route map unavailable");
 await cache.put(LEGACY_MAP_URL,response.clone());
 return response.json();
}
async function routeLegacyRequest(request,url,clientId){
 const client=clientId?await self.clients.get(clientId):null;
 // Only nested module frames are routed. Top-level CORE paths stay untouched.
 if(!client||client.frameType!=="nested")return null;
 let map;
 try{map=await legacyMap()}catch{return null}
 const route=(request.mode==="navigate"?map.navigation?.[url.pathname]:null)||map.assets?.[url.pathname]||map.navigation?.[url.pathname];
 if(!route)return null;
 const target=new URL(route,self.location.origin);
 target.search=url.search;
 try{
  const response=await fetch(target.href,{credentials:"same-origin",cache:request.cache});
  if(response.ok)return response;
 }catch{}
 return null;
}
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/functions/")||url.pathname.startsWith("/rest/")||url.pathname.startsWith("/auth/"))return;
 event.respondWith((async()=>{
  const legacy=await routeLegacyRequest(request,url,event.clientId);
  if(legacy)return legacy;
  if(request.mode==="navigate"){
   return fetch(request).then(response=>{
    if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put("/",copy));}
    return response;
   }).catch(async()=>await caches.match("/")||Response.error());
  }
  if(APP_SHELL_PATHS.has(url.pathname))return caches.match(request,{ignoreSearch:true}).then(cached=>cached||fetch(request));
  return fetch(request);
 })());
});
