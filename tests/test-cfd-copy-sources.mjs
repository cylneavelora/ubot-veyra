import assert from 'node:assert/strict'
process.env.BROADCAST_DATA_FILE='./data/bc2.json'
const mod = await import('../PyroUbot/modules/broadcast.js')
const handlers={}; mod.default({registry:{register(n,h){for(const x of [].concat(n))handlers[x]=h}}})
async function scenario(src, client2={}){
  const calls=[]
  const peers=[1,2,3].map(i=>({id:-100-i,type:'chat',isGroup:true,chatType:'supergroup',title:'G'+i}))
  const client={iterDialogs:async function*(){for(const p of peers)yield{peer:p}},
    getMessages:async()=>[src],getReplyTo:async()=>src,
    forwardMessages:async o=>{calls.push(['fwd',!!o.noAuthor])},...client2}
  client.sendCopy=client2.sendCopy||(async()=>{calls.push(['copy'])})
  const rich={emoji:()=>'',isSavedMessages:true,reply:async(h,o)=>o?.trackInline?{ok:true,messageId:1,key:o.key,inlineMessageId:'I'}:{ok:true}}
  const msg={id:10,chat:{id:9},replyToMessage:src}
  const mgr={controlUI:{editRich:async()=>{}}}
  await handlers.cfd({client,msg,self:{id:9,username:'x'},rich,rawArgs:'group copy',manager:mgr,prefix:'.'})
  return calls
}
let c=await scenario({id:5,chat:{id:9}}); console.log('rich:',c.map(x=>x.join(':')).join(' ')); assert.ok(c.every(x=>x[0]==='fwd'&&x[1]))
c=await scenario({id:5,text:'hai',media:{type:'photo'},chat:{id:9}}); console.log('photo:',c.map(x=>x[0]).join(' ')); assert.ok(c.every(x=>x[0]==='copy'))
c=await scenario({id:5,text:'x',chat:{id:9}},{sendCopy:async()=>{throw new Error('MESSAGE_EMPTY')}}); console.log('copyfail:',c.map(x=>x.join(':')).join(' ')); assert.ok(c.every(x=>x[1]))
console.log('PASS');process.exit(0)
