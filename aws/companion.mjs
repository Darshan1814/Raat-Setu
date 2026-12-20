import {readFileSync,writeFileSync} from 'node:fs'
const fn=readFileSync('build/index.cjs','utf8')
const tools=fn.replaceAll('expiresAt','ttl').slice(fn.indexOf('const {SSMClient')).replace('pk:{S:k}','id:{S:"tools:"+k}')
writeFileSync('build/companion.js',fn.slice(0,fn.indexOf('exports.handler='))+tools+`
exports.handler=async event=>{
 if(event?.rawPath==='/tools'&&event?.requestContext?.http)return assist(event)
 return response(404,{})
}
`)
