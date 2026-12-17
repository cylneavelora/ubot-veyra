import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
process.env.OWNER_RICH_RELAY_ID = '123456789'
const src = resolve('PyroUbot/modules/buildauto.js')
const { relayTest, run } = await import(pathToFileURL(src))

const tests = []
const check = (name, fn) => { fn(); tests.push(name) }
check('JSON objects skipped', () => assert.equal(relayTest.isRichResult({text: '{"h1":"test"}', via_bot: {username:'buildrichbot'}}), false))
check('JSON arrays skipped', () => assert.equal(relayTest.isRichResult({text: '[{"h1":"test"}]', via_bot: {username:'buildrichbot'}}), false))
check('JSON label skipped', () => assert.equal(relayTest.isRichResult({text: 'json\n[{"h1":"x"}]', via_bot: {username:'buildrichbot'}}), false))
check('Rich via builder accepted', () => assert.equal(relayTest.isRichResult({text: 'Halo Rich', via_bot: {username:'buildrichbot'}}), true))
check('URL keyboard accepted', () => assert.equal(relayTest.isRichResult({text: 'Hello', reply_markup: {inline_keyboard:[[ {text:'Go',url:'https://t.me'} ]]}}), true))
check('Only URL buttons cloned', () => assert.deepEqual(relayTest.extractSafeUrlKeyboard({reply_markup:{inline_keyboard:[[{text:'Go',url:'https://t.me/a'},{text:'Click',callback_data:'key'}]]}}), {inline_keyboard: [[{text:'Go',url:'https://t.me/a'}]]}))
check('No javascript URL', () => assert.equal(relayTest.extractSafeUrlKeyboard({reply_markup:{inline_keyboard:[[{text:'Bad',url:'javascript:alert(1)'}]]}}), undefined))
check('Processing panel skipped', () => assert.equal(relayTest.isRichResult({text:'PILIH OPSI',via_bot:{username:'buildrichbot'}}), false))

const S = Symbol.for('meymell.ownerRichRelay.state.v1')
const B = Symbol.for('meymell.ownerRichRelay.botApi.v1')
const H = Symbol.for('meymell.ownerRichRelay.botUpdate.v1')
const calls = []
let seq=100
const api = {
  getMe: async () => ({id:556, username:'testcontrolbot'}),
  sendMessage: async (p) => { calls.push(['ownerprompt',p]); return {message_id:++seq} },
  copyMessage: async (p) => { calls.push(['copy2requester',p]); return {message_id:++seq} },
  deleteMessage: async (p) => { calls.push(['deleteowner',p]); return true }
}
globalThis[B] = api
const requester = {
  getHistory: async () => [{id:55}],
  sendText: async (...args) => { calls.push(['requesterSend',...args]); return {id:++seq} },
  forwardMessagesById: async (p) => { calls.push(['noAuthor',p]); return [{id:++seq}] },
  sendCopy: async p => { calls.push(['sendCopy',p]); return {id:++seq} },
  deleteMessages: async (...args) => { calls.push(['cleanrequester',...args]) }
}
const owner = {
  sendText: async (...args) => { calls.push(['ownerCmd',...args]); return {id:++seq} }
}
const ctx = {
  client: requester, msg:{id:500,chat:{id:-100987},replyText: async t => { calls.push(['ack',t]) }},
  self:{id:999555},manager:{get:()=>({client:owner})},rawArgs:'Buat banner promo', prefix:'.'
}
await run(ctx)
await new Promise(r=>setTimeout(r,800))
assert.equal(calls.filter(x=>x[0]==='ownerprompt').length,1)
assert.equal(calls.filter(x=>x[0]==='ownerCmd').length,1)
const act = globalThis[S].active
assert.equal(act.phase,'waiting')
assert.equal(act.ownerPromptId>0,true)
// Simulate JSON result followed by Rich result; only final copied.
globalThis[H]({chat:{id:123456789,type:'private'}, message:{message_id:104,from:{id:123456789},text:'[{"h1":"json"}]',via_bot:{username:'buildrichbot'}}})
assert.equal(globalThis[S].active.candidates.length,0)
globalThis[H]({chat:{id:123456789,type:'private'},message:{message_id:105,from:{id:123456789},text:'RICH DONE',via_bot:{username:'buildrichbot'},reply_markup:{inline_keyboard:[[{text:'Join',url:'https://t.me/example'}]]}}})
await new Promise(r=>setTimeout(r,4600))
assert.equal(calls.filter(x=>x[0]==='copy2requester').length,1)
assert.equal(calls.filter(x=>x[0]==='noAuthor').length,1)
assert.equal(calls.filter(x=>x[0]==='noAuthor')[0][1].noAuthor,true)
assert.equal(globalThis[S].active,null)
console.log(`LULUS ${tests.length + 7} tes offline`)
