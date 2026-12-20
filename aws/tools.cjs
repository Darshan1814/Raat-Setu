const {SSMClient,GetParameterCommand}=require('@aws-sdk/client-ssm')
const {DynamoDBClient,GetItemCommand,PutItemCommand,UpdateItemCommand}=require('@aws-sdk/client-dynamodb')
const ssm=new SSMClient({maxAttempts:1}), ddb=new DynamoDBClient(),TableName=process.env.CACHE
async function provider(name,url,options){
 const key=(await ssm.send(new GetParameterCommand({Name:'/raatsetu/'+name,WithDecryption:true}))).Parameter.Value
 const headers={groq:{Authorization:'Bearer '+key},serper:{'X-API-KEY':key},rapidapi:{'X-RapidAPI-Key':key,'X-RapidAPI-Host':'weatherapi-com.p.rapidapi.com'}}[name]
 const res=await fetch(url,{...options,headers:{...headers,'Content-Type':'application/json'},signal:AbortSignal.timeout(6500),redirect:'error'})
 if(!res.ok){const code=(await res.json().catch(()=>({}))).error?.code;throw Object.assign(Error('upstream'),{name:'Upstream'+res.status+(typeof code==='string'&&/^[a-z_]{1,40}$/.test(code)?code:'')})}
 return res.json()
}
async function assist(event){
 const reply=(statusCode,data)=>({...response(statusCode,data),headers:{'content-type':'application/json','cache-control':'no-store'}})
 if(event.requestContext.http.method==='GET')return reply(200,{client:process.env.CLIENT})
 const user=event.requestContext.authorizer?.jwt?.claims
 if(!user?.sub||user.email_verified!=='true'&&user.email_verified!==true)return reply(403,{})
 try{
 const {mode,id,q,hi}=JSON.parse(event.body)
 const now=Math.floor(Date.now()/1000)
 const cacheKey=k=>({TableName,Key:{pk:{S:k}}})
 if(!['weather','sources','chat'].includes(mode))return reply(400,{})
 for(const [k,n] of [[user.sub,30],['all',500]]){
 await ddb.send(new UpdateItemCommand({...cacheKey(k+'-'+Math.floor(now/86400)),ExpressionAttributeNames:{'#expiry':'expiresAt'},UpdateExpression:'SET #expiry = :t ADD usesToday :i',ConditionExpression:'attribute_not_exists(usesToday) OR usesToday < :n',ExpressionAttributeValues:{':t':{N:String(now+86400)},':n':{N:String(n)},':i':{N:'1'}}}))
 }
 const pk=cacheKey(mode==='weather'?'weather-IN-Delhi':mode)
 if(mode!=='chat'){
 const item=(await ddb.send(new GetItemCommand(pk))).Item
 if(+item?.expiresAt.N>now)return reply(200,JSON.parse(item.payload.S))
 }
 let data={time:now}
 if(mode==='weather'){
 const {location:loc,current:c}=await provider('rapidapi','https://weatherapi-com.p.rapidapi.com/current.json?q=28.6139,77.2090')
 if(loc?.country!=='India'||Math.abs(loc.lat-28.61)>.4||Math.abs(loc.lon-77.21)>.4)throw Error('Unexpected region')
 data={...data,temp:c.temp_c,feel:c.feelslike_c,wind:c.wind_kph,updated:c.last_updated}
 }else if(mode==='sources'){
 const s=await provider('serper','https://google.serper.dev/search',{method:'POST',body:JSON.stringify({q:'site:delhishelterboard.in night shelters Delhi winter action plan rescue',gl:'in'})})
 data.links=s.organic.filter(x=>/^https:\/\/(www\.)?delhishelterboard\.in\//i.test(x.link)).slice(0,6).map(({title,link})=>({title,link}))
 }else{
 const db=await readReport(),r=db.rows.find(x=>x.id===id)
 if(!r||typeof q!=='string'||!q.trim()||q.length>400)return reply(400,{})
 const ans=await provider('groq','https://api.groq.com/openai/v1/chat/completions',{method:'POST',body:JSON.stringify({model:'openai/gpt-oss-20b',reasoning_effort:'low',max_completion_tokens:950,temperature:0.1,messages:[{role:'system',content:'Explain only the attached public Delhi shelter record in '+(hi?'Hindi':'English')+'. Keep it brief. History is alternating day and night counts, null is unknown. Never infer current vacancy, eligibility, bookings, directions or dispatch. No phone numbers. Suggest contacting staff. Data: '+JSON.stringify({dates:db.dates,r})},{role:'user',content:q}]})})
 return reply(200,{answer:ans.choices[0].message.content})
 }
 await ddb.send(new PutItemCommand({TableName,Item:{...pk.Key,payload:{S:JSON.stringify(data)},expiresAt:{N:String(now+(mode==='weather'?900:21600))}}}))
 return reply(200,data)
 }catch(e){console.log('tools failure',e.name);return reply(e.name==='ConditionalCheckFailedException'?429:503,{code:e.name})}
}
