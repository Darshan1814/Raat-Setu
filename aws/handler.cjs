// stack.mjs prepends the same parser used to create the bundled directory.
const {S3Client,GetObjectCommand,PutObjectCommand}=require('@aws-sdk/client-s3')
const s3=new S3Client({maxAttempts:2})
const obj={Bucket:process.env.DATA_BUCKET,Key:'current.json'}
const log=(name,extra={})=>console.log(JSON.stringify({event:name,...extra}))
async function readReport(){
 try{
  const doc=await s3.send(new GetObjectCommand(obj))
  return JSON.parse(await doc.Body.transformToString())
 }catch(e){if(e.name==='NoSuchKey'||e.$metadata?.httpStatusCode===404)return null;throw e}
}
async function upstream(path){
 const req=await fetch(SOURCE+path,{redirect:'error',signal:AbortSignal.timeout(17000),
   headers:{'user-agent':'RaatSetu/2.0 (public Delhi night shelter data refresh)','accept':'text/html'}})
 if(!req.ok)throw Error('upstream status '+req.status)
 const bytes=await req.arrayBuffer()
 if(bytes.byteLength>7000000)throw Error('oversize upstream response')
 return new TextDecoder('windows-1252').decode(bytes)
}
const response=(statusCode,body)=>({statusCode,body:JSON.stringify(body),headers:{'content-type':'application/json; charset=utf-8','cache-control':statusCode===200?'public, max-age=900':'no-store','x-content-type-options':'nosniff'}})
exports.handler=async function(event){
 if(event?.rawPath==='/tools')return assist(event)
 if(event?.requestContext?.http){
  if(event.requestContext.http.method!=='GET'||event.rawPath!=='/shelters')return response(404,{error:'Not found'})
  const report=await readReport()
  return report?response(200,report):response(503,{error:'Report not ready'})
 }
 if(event?.source!=='aws.events'&&event?.action!=='refresh')throw Error('Invalid trigger')
 const [a,b,previous]=await Promise.all([upstream(REPORT),upstream(DIRECTORY),readReport()])
 const next=parseReports(a,b)
 if(!newer(next,previous))throw Error('Source regressed. Original retained.')
 await s3.send(new PutObjectCommand({...obj,Body:JSON.stringify(next),ContentType:'application/json',ServerSideEncryption:'AES256'}))
 const result={checked:next.checked,date:next.dates.at(-1),...summarize(next.rows)}
 log('refresh',result)
 return result
}
