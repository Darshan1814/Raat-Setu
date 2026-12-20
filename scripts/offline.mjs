import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const walk = (dir) =>
  readdirSync(dir).flatMap((n) =>
    statSync(dir + '/' + n).isDirectory() ? walk(dir + '/' + n) : [dir + '/' + n],
  )
const files = [
  '/',
  ...walk('out')
    .filter((x) => x.match(/\.(js|css|woff|svg|png|webmanifest|json)$/) && !x.endsWith('/sw.js'))
    .map((x) => x.slice(3)),
]
const key = createHash('sha256')
  .update(readFileSync('out/index.html'))
  .update(readFileSync('out/source.json'))
  .digest('hex')
  .slice(0, 12)
writeFileSync(
  'out/sw.js',
  `
const version='raatsetu-${key}', assets=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('raatsetu-')&&k!==version)await caches.delete(k);await self.clients.claim()})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(url.origin!==self.location.origin||e.request.method!=='GET')return
 if(e.request.mode==='navigate'||url.pathname==='/source.json'||url.pathname==='/shelters.json'){
  e.respondWith(fetch(e.request).catch(()=>caches.match(e.request.mode==='navigate'?'/':url.pathname)));return
 }
 if(assets.includes(url.pathname))e.respondWith(caches.match(url.pathname).then(r=>r||fetch(e.request)))
})
`,
)
console.log('Offline cache', key, files.length, 'assets')
