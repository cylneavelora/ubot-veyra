import assert from 'node:assert/strict'
process.env.BROADCAST_DATA_FILE='./data/bc.json'
const mod = await import('../PyroUbot/modules/broadcast.js')
const handlers = {}
mod.default({ registry: { register(n,h){ for (const x of [].concat(n)) handlers[x]=h } } })
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
function run({inline=true, saved=false}){
  const edits=[], replies=[]
  const peers=[1,2].map(i=>({id:-100-i,type:'chat',isGroup:true,chatType:'supergroup',title:'G'+i}))
  const client={
    iterDialogs:async function*(){ for(const p of peers) yield {peer:p} },
    getMessages:async()=>[{id:5,text:'tes',chat:{id:saved?9:-1}}],
    getReplyTo:async()=>({id:5,text:'tes',chat:{id:saved?9:-1}}),
    sendCopy:async()=>{},forwardMessages:async()=>{},
  }
  const controlUI={ editRich:async(o)=>{edits.push(o)}, sendRich:async()=>({message_id:1}) }
  const rich={ emoji:v=>'', isSavedMessages:saved,
    reply: async (html,o)=>{ replies.push({html,o}); return o?.trackInline ? {ok:true,messageId:77,key:o.key,inlineMessageId:inline?'IID':''} : {ok:true,messageId:78} } }
  const msg={id:10,chat:{id:saved?9:-1},replyToMessage:{id:5}}
  return {edits,replies,go:()=>handlers.cfd({client,msg,self:{id:9,username:'x'},rich,rawArgs:'group copy',manager:{controlUI},prefix:'.'})}
}
const t=run({}); await t.go()
const pcts=t.edits.map(e=>/(\d+)%/.exec(e.html)?.[1])
console.log('edits pct:',pcts.join(','),'| inline ids:',[...new Set(t.edits.map(e=>e.inlineMessageId))])
assert.equal(pcts.at(-1),'100'); assert.ok(pcts.includes('50'))
assert.ok(t.edits.every(e=>e.inlineMessageId==='IID'&&e.bodyButtons===false))
assert.deepEqual(t.edits.at(-1).replyMarkup,{inline_keyboard:[]})
assert.ok(t.replies[0].o.replyMarkup.inline_keyboard[0][0].callback_data.startsWith('cfdp:stop:'))
console.log('replies:',t.replies.length,'(start + selesai)')
const s=run({saved:true}); await s.go(); assert.equal(s.edits.at(-1).inlineMessageId,'IID'); console.log('saved ok')
const n=run({inline:false,saved:true}); await n.go(); console.log('no-inline-id saved: edits',n.edits.length)
process.exit(0)
