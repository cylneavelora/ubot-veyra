import assert from 'node:assert/strict'
import { mkdtemp, mkdir, copyFile, readFile, writeFile, rm } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const src = resolve(process.env.TEST_SOURCE || './buildauto-original.js')
const ctl = resolve(process.env.TEST_CONTROL || './control-bot-original.js')
const patch = resolve('scripts/install-relay.mjs')
const dir = await mkdtemp(join(tmpdir(), 'relay-grammar-fix-'))
try {
  await mkdir(join(dir, 'PyroUbot/modules'), { recursive: true })
  await mkdir(join(dir, 'PyroUbot/core'), { recursive: true })
  await copyFile(src, join(dir, 'PyroUbot/modules/buildauto.js'))
  await copyFile(ctl, join(dir, 'PyroUbot/core/control-bot.js'))
  await mkdir(join(dir, 'scripts'))
  await copyFile(patch, join(dir, 'scripts/install-relay.mjs'))
  await writeFile(join(dir,'package.json'), JSON.stringify({type:'module'}))
  const execute = () => spawnSync('node', ['scripts/install-relay.mjs'], { cwd:dir, encoding:'utf8' })
  const first = execute()
  assert.equal(first.status, 0, first.stderr || first.stdout)
  const fixedPath = join(dir, 'PyroUbot/modules/buildauto.js')
  const fixed = await readFile(fixedPath,'utf8')
  assert.match(fixed, /api\.raw\.sendMessage\(\{/)
  assert.match(fixed, /api\.raw\.copyMessage\(payload\)/)
  assert.match(fixed, /api\.raw\.deleteMessage\(\{/)
  assert(!/\bapi\.sendMessage\s*\(\s*\{/.test(fixed))
  assert.equal(spawnSync('node', ['--check',fixedPath], {cwd:dir}).status, 0)
  const ctlFixed = await readFile(join(dir,'PyroUbot/core/control-bot.js'),'utf8')
  assert.match(ctlFixed, /MEYMELL_OWNER_RICH_RELAY_MIDDLEWARE_V1/)
  assert.equal(spawnSync('node', ['--check','PyroUbot/core/control-bot.js'],{cwd:dir}).status,0)
  const second = execute()
  assert.equal(second.status,0,second.stderr)
  assert.equal(await readFile(fixedPath,'utf8'),fixed,'second install must not change module')
  assert.equal(await readFile(join(dir,'PyroUbot/core/control-bot.js'),'utf8'),ctlFixed,'second install must not change hook')
  console.log('PATCH OK: syntax, 3 fixes, hook, idempotence.')

  process.env.OWNER_RICH_RELAY_ID = '123456789'
  const { run, relayTest } = await import(pathToFileURL(fixedPath))
  const S = Symbol.for('meymell.ownerRichRelay.state.v1')
  const B = Symbol.for('meymell.ownerRichRelay.botApi.v1')
  const H = Symbol.for('meymell.ownerRichRelay.botUpdate.v1')
  const logs = []
  let id = 1000
  globalThis[B] = {
    getMe: async()=>({id:89,username:'relay_test_bot'}),
    raw: {
      sendMessage: async (payload) => {
        assert.equal(typeof payload,'object');assert.equal(payload.chat_id,123456789)
        assert.equal(payload.text,'Buat promo rich');
        logs.push('bot sends non-empty text')
        return {message_id:++id}
      },
      copyMessage: async (p) => {
        assert.equal(typeof p,'object')
        assert.equal(p.chat_id,999)
        assert.equal(p.from_chat_id,123456789)
        assert.equal(typeof p.message_id,'number')
        logs.push('bot copy')
        return {message_id:++id}
      },
      deleteMessage: async (p) => {
        assert.equal(typeof p,'object')
        logs.push('bot cleanup')
        return true
      }
    }
  }
  const userClient = {
    getHistory: async()=>[{id:11}],
    sendText: async()=>({id:++id}),
    forwardMessagesById: async(a)=>{assert.equal(a.noAuthor,true); logs.push('forward noAuthor');return [{id:++id}]},
    deleteMessages: async()=>{logs.push('delete temp')}
  }
  const ownerClient={sendText:async(peer,text,opts)=>{
    assert.equal(peer,'@relay_test_bot')
    assert.equal(text,'.buildauto')
    assert.ok(opts.replyTo)
    logs.push('owner builder command')
    return {id:++id}
  }}
  const request={
    client:userClient,
    msg:{id:400,chat:{id:-100123},replyText:async()=>{}},
    self:{id:999},manager:{get:()=>({client:ownerClient})},
    rawArgs:'Buat promo rich',prefix:'.'
  }
  await run(request)
  await new Promise(r=>setTimeout(r,620))
  assert.equal(globalThis[S].active?.phase,'waiting')
  const ownerPromptId=globalThis[S].active?.ownerPromptId
  assert.ok(ownerPromptId)
  globalThis[H]({chat:{type:'private',id:123456789},message:{message_id:ownerPromptId+3,from:{id:123456789},via_bot:{username:'buildrichbot'},text:'[{"h1":"raw json"}]'}})
  assert.equal(globalThis[S].active.candidates.length,0)
  globalThis[H]({chat:{type:'private',id:123456789},message:{message_id:ownerPromptId+4,from:{id:123456789},via_bot:{username:'buildrichbot'},text:'RICH RESULT',reply_markup:{inline_keyboard:[[{text:'Join',url:'https://t.me/example'}]]}}})
  await new Promise(r=>setTimeout(r,4350))
  assert.ok(logs.includes('bot sends non-empty text'))
  assert.ok(logs.includes('owner builder command'))
  assert.ok(logs.includes('bot copy'))
  assert.ok(logs.includes('forward noAuthor'))
  assert.ok(logs.includes('bot cleanup'))
  assert.equal(globalThis[S].active,null)
  assert.equal(relayTest.isRichResult({text:'[{"h1":"json"}]',via_bot:{username:'buildrichbot'}}),false)
  console.log('RELAY MOCK OK: no empty text; owner reply; skip JSON; raw copy; noAuthor; cleanup; finish.')
} finally {
  await rm(dir, {recursive:true, force:true})
}
