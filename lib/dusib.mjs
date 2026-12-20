// Allowlist the two published tables. Never insert upstream HTML into the DOM.
export const REPORT='/occupancy-report/index-dt.php'
export const DIRECTORY='/occupancy-report/index-ag2.php'
export const SOURCE='https://delhishelterboard.in'
export const PLAN=SOURCE+'/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf'
export const DETAILS=SOURCE+'/occupancy-report/ns-detail.php?nsid='
const text=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&#0?39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim()
const numeric=s=>/^\d+$/.test(s)
function cells(html){
 if(typeof html!=='string'||html.length>7000000||!html.includes('NS Code'))throw Error('Invalid DUSIB table')
 return Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi),m=>Array.from(m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]\s*>/gi),t=>text(t[1])))
}
function isoDate(v){
 const s=v.split('/').reverse().join('-')
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s).toISOString().slice(0,10)!==s)throw Error('Bad date')
 return s
}
export function parseReports(occupancy,directory,asOf=new Date()){
 const reports=cells(occupancy),list=cells(directory)
 const index=new Map(list.filter(r=>r.length===12&&numeric(r[0])&&numeric(r[1])).map(r=>[+r[1],r]))
 const dates=reports.find(r=>r[1]==='NS Code'&&r[3]==='Capacity')?.slice(5,-1).map(isoDate)
 const daynight=reports.find(r=>r[0]==='Day')
 if(!dates?.length||!daynight||daynight.length!==2*(dates.length+1)||daynight.some((v,i)=>v!==(i%2?'Night':'Day'))||dates.some((d,i)=>i&&d<=dates[i-1])||dates.at(-1)>new Date(+asOf+19800000).toISOString().slice(0,10))throw Error('Unrecognised date columns')
 const rows=[], seen=new Set()
 for(const r of reports){
  if(!numeric(r[0])||!numeric(r[1]))continue
  const id=+r[1],dir=index.get(id)
  if(seen.has(id)||!dir||r[2].toLowerCase()!==dir[3].toLowerCase()||!numeric(r[3])||+r[3]!==+dir[5]||!r[2]||r.length!==dates.length*2+7)throw Error('Directory mismatch '+id)
  seen.add(id)
  const history=r.slice(5,-2).map(n=>{if(n==='NA'||n==='')return null;if(!numeric(n))throw Error('Unknown occupancy');return +n})
  rows.push({id,name:r[2],district:dir[2]||'Unspecified',group:dir[10]||'Unspecified',type:dir[4],agency:r[4],capacity:+r[3],revised:numeric(dir[6])?+dir[6]:null,history})
 }
 if(rows.length<100||rows.length>2000||!rows.some(r=>r.history.some(n=>n!==null)))throw Error('Incomplete report')
 return {schema:2,checked:asOf.toISOString(),dates,rows}
}
export function newer(a,b){
 if(!b)return true
 if(a.dates.at(-1)!==b.dates.at(-1))return a.dates.at(-1)>b.dates.at(-1)
 const n=x=>x.rows.filter(r=>r.history.at(-1)!=null).length
 return n(a)>=n(b)&&a.rows.length>=b.rows.length*.9
}
export const code=id=>String(id).padStart(3,'0')
export const clean=x=>x.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
export const reportDate=(d,hi=false,year=false)=>new Date(d+'T00:00:00Z').toLocaleDateString(hi?'hi-IN':'en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'Asia/Kolkata'})
export function metric(r,night=true){return r.history.at(night?-1:-2)}
export function summarize(rows,night=true){
 const known=rows.filter(r=>metric(r,night)!==null)
 return {total:rows.length,reporting:known.length,missing:rows.length-known.length,occupied:known.reduce((n,r)=>n+metric(r,night),0),capacity:known.reduce((n,r)=>n+r.capacity,0)}
}
export function search(rows,{query='',district='',group='',type='',report='',night=true,size=0,saved=null,sort='recent'}){
 const normal=x=>clean(x).replace(/\bkashm(?:ire|ere|iri)\b/g,'kashmere').replace(/\bpaharganj\b/g,'pahar ganj').replace(/\bnizamudin\b/g,'nizamuddin')
 const wordsInQuery=normal(query)
 const exact=wordsInQuery.match(/^(?:(?:ns|ns code|shelter) *)?(\d{1,4})$/)
 const keywords=wordsInQuery.split(' ').filter(Boolean)
 const found=rows.filter(r=>{
  if((district&&r.district!==district)||(group&&r.group!==group)||(type&&r.type!==type)||(saved&&!saved.includes(r.id)))return false
  const count=metric(r,night)
  if((report==='known'&&count===null)||(report==='missing'&&count!==null)||(size&&(count==null||r.capacity-count<size)))return false
  if(exact)return r.id===Number(exact[1])
  const words=normal([code(r.id),r.name,r.district,r.agency,r.group].join(' '))
  return keywords.every(t=>words.includes(t))
 })
 const rank=r=>(metric(r,night)===null?4:0)+(r.type==='Summer Shelters'?2:['General','Families','Women'].includes(r.group)?0:1)
 return found.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name)||a.id-b.id:sort==='code'?a.id-b.id:sort==='capacity'?b.capacity-a.capacity||a.id-b.id:rank(a)-rank(b)||a.id-b.id)
}
export const csvCell=x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,m=>"'"+m).replaceAll('"','""')+'"'
