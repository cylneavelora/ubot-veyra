/**
 * Meymell AutoAI V15 — model response as-is; attempt Nahida voice, fall back to original Rich TEXT on unsuitable or failed voice.
 * Commands: .autoai on|off|status|clear|offline|always; .meymell <rule>|rules|del <id>|clear
 * Owner may also type "celine ..." when the optional verified installer hook is installed.
 * Saves original Telegram replies in Saved Messages; uses MTcute native typing (no loading text).
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createRichPayload, deleteRichPayload } from '../core/rich-bridge.js'
import { InputMedia } from '@mtcute/node'
import { premiumEmoji } from '../core/helpers/rich-ui.js'
import { config } from '../config.js'
import { spawn } from 'node:child_process'
import os from 'node:os'
import { lookup } from 'node:dns/promises'
import net from 'node:net'

export const meta = { title: 'AutoAI Private Rich & Forward', category: 'AI', description: 'AutoAI multi-model dari .env untuk DM, VOICE Nahida atau TEXT, aturan owner diteruskan dari Saved Messages.', emoji: 'sparkle', usage: '{prefix}autoai on|off|status|clear; {prefix}<nama-ubot> ...' }
const DIR = path.resolve(process.cwd(), 'data')
const MEDIA_DIR = path.join(DIR, 'celine-autoai-media')
const SETTINGS = path.join(DIR, 'autoai-settings.json')
const PREFS = path.join(DIR, 'autoai-v7-prefs.json') // V8 uses V7 file so preferences survive upgrades
// NOTE: Telegram cannot reliably reveal the owner's live app-online status. Outgoing-owner activity + manual away/available are supported.
const IDLE_MS_DEFAULT = 10 * 60_000
const TTS_URL = 'https://api-faa.my.id/faa/tts-legkap'
const MAX_TTS_AUDIO = 14 * 1024 * 1024
const MAX_VOICE_TOTAL_BYTES = 24 * 1024 * 1024
const PENDING_MS = 5 * 60_000
const MAX_VOICE_CHARS = 3200 // Absolute input safety; excess content is sent as complete TEXT instead.
const DEFAULT_TTS_MAX_CHARS = 1200 // Normal responses longer than this use original TEXT, never cut mid-answer.
const TTS_CHUNK_CHARS = 580
const TTS_MAX_PARTS = 7
const TTS_MAX_WAIT_MS = 120000
const AI_MAX_WAIT_MS = 120000
const busyChats = new Set()
const suppressedOutgoingChats = new Map()
const lastOutgoing = new Map()
const processStarted = Date.now()
const STATE = path.join(DIR, 'celine-autoai-v2.json')
const API = 'https://bandelbanget.xyz/v1/chat/completions'
// Models are exclusively taken from model_autoai in .env; NEVER silently select a hardcoded provider.
const MAX_MEDIA = 12 * 1024 * 1024
const MAX_INPUT = 3500
const MAX_OUTPUT = 3200 // single Telegram Rich message safe boundary
const MAX_MODEL_OUTPUT = 18000 // do not truncate detailed TEXT at one Telegram message
const MAX_TEXT_PARTS = 8
const MAX_TEXT_HISTORY = 7500
const MAX_HISTORY = 30 // pesan individu: hingga 15 percakapan bolak-balik
const MAX_PEERS = 3000
const MAX_RULES = 50
const RECENT_DELETE_MS = 10 * 60_000
const MAX_ALBUM = 10
const MAX_DAYS = 90
const queue = new Map()
const processed = new Map()
let state = null
let writeQueue = Promise.resolve()
let prefsWriteQueue = Promise.resolve()
let enabledWriteQueue = Promise.resolve()
const norm = x => String(x ?? '').trim()
const low = x => norm(x).toLocaleLowerCase('id-ID')
const safeErr = err => norm(err?.message || err).replace(/sk-[\w-]+/g, '[KEY]').replace(/https?:\/\/\S+/g, '[ENDPOINT]').slice(0, 140)
const short = (s, n = 55) => norm(s).slice(0, n)
const brandName = () => String(config?.botName || process.env.__UBOT_BRAND_NAME || process.env.USERBOT_NAME || 'Userbot').trim() || 'Userbot'
const brandCmd = () => brandName().toLowerCase().replace(/[^a-z0-9_]/g, '') || 'ubot'
const ownerName = self => short(self?.displayName || [self?.firstName, self?.lastName].filter(Boolean).join(' ') || self?.username || brandName(), 44)
const ownerId = self => String(self?.id || '')
const kfor = (self, chat) => ownerId(self) + ':' + String(chat)
const today = () => Date.now()
const stateBlank = () => ({ version: 2, chats: {}, rules: {} })
const asObj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}
const limitText = (s, max) => norm(s).slice(0, max)
// Runtime settings are read from .env at request time so changing a model or key
// does not require a Pterodactyl/Node restart. Never include credentials in logs.
const LIMIT_OWNER_ID = 12233551
const noticeLast = new Map()
let cachedEnv = { loaded: 0, values: {} }
function parseDotEnv(source) {
  const out = Object.create(null)
  for (const raw of String(source).split(/\r?\n/)) {
    const match = raw.match(/^\s*(?:export\s+)?([a-zA-Z_][\w]*)\s*=\s*(.*)\s*$/)
    if (!match) continue
    let value = match[2].trim()
    if ((value[0] === '"' && value.at(-1) === '"') || (value[0] === "'" && value.at(-1) === "'")) {
      value = value.slice(1, -1)
      if (match[2].trim()[0] === '"') value = value.replace(/\\n/g,'\n')
    } else value = value.replace(/\s+#.*$/, '')
    out[match[1]] = value
  }
  return out
}
async function readLiveEnv() {
  if (Date.now() - cachedEnv.loaded < 2000) return cachedEnv.values
  const fresh = await fs.readFile(path.join(process.cwd(),'.env'),'utf8').catch(e => e.code === 'ENOENT' ? '' : null)
  if (fresh !== null) cachedEnv = {loaded:Date.now(), values:parseDotEnv(fresh)}
  return cachedEnv.values
}
async function liveConfig() {
  const file = await readLiveEnv()
  // Explicit key in .env takes priority over stale process.env values.
  const get = (...keys) => keys.map(k => file[k] ?? process.env[k]).find(x => norm(x)) || ''
  const rawModels = get('model_autoai','MODEL_AUTOAI','AUTOAI_MODELS','AUTOAI_MODEL')
  const models = [...new Set(rawModels.split(/[,;\s]+/).map(x=>x.trim()).filter(x=>/^[a-z\d][a-z\d._:/+-]{0,127}$/i.test(x)))].slice(0, 4)
  const speedRaw = Number(get('AUTOAI_VOICE_SPEED','autoai_voice_speed') || 0.76)
  // Separate limit: older AUTOAI_VOICE_MAX_CHARS=140/520 and VOICE_TARGET_SECONDS are ignored.
  // V15 no longer compresses responses or enforces 10 seconds.
  const ttsMaxRaw = Number(get('AUTOAI_TTS_MAX_CHARS') || DEFAULT_TTS_MAX_CHARS)
  const idleRaw = Number(get('AUTOAI_IDLE_MINUTES') || IDLE_MS_DEFAULT/60000)
  const endpoint = get('AUTOAI_API_URL') || API
  return {
    models, // empty when unset: signal a configuration error instead of silently using a GPT model
    key: get('AUTOAI_API_KEY','BANDELBANGET_API_KEY'),
    endpoint,
    botToken:get('BOT_TOKEN'),
    voiceSpeed: Number.isFinite(speedRaw) ? Math.max(0.65,Math.min(1, speedRaw)) : 0.76,
    ttsMaxChars: Number.isFinite(ttsMaxRaw) ? Math.max(300, Math.min(MAX_VOICE_CHARS, Math.floor(ttsMaxRaw))) : DEFAULT_TTS_MAX_CHARS,
    idleMs: Number.isFinite(idleRaw) ? Math.max(60_000,Math.min(3_600_000,idleRaw*60000)) : IDLE_MS_DEFAULT
  }
}
function isLimitStatus(status, body='') {
  return [402,429].includes(Number(status)) || (Number(status) === 403 && /(?:quota|limit|credit|balance|billing)/i.test(String(body)))
}
// Notifications contain just model and reason; never chat content or API secrets.
async function alertOwner(service, status, cause='limit') {
  try {
    const cfg=await liveConfig()
    if (!cfg.botToken) {console.warn('[AUTOAI V10] Bot owner alert skipped: BOT_TOKEN missing');return false}
    const key=`${service}:${status}:${cause}`
    const now=Date.now()
    if (now - (noticeLast.get(key)||0) < 30*60_000) return false
    noticeLast.set(key,now)
    const msg=`⚠️ AutoAI — batas API\nLayanan/model: ${String(service).slice(0,75)}\nStatus: ${String(status).slice(0,20)}\nPenyebab: ${String(cause).slice(0,60)}\nPeriksa kuota atau ganti model_autoai di .env.`
    const rsp=await fetch(`https://api.telegram.org/bot${encodeURIComponent(cfg.botToken)}/sendMessage`,{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({chat_id:LIMIT_OWNER_ID,text:msg,disable_web_page_preview:true}),
      signal:AbortSignal.timeout(9000)
    })
    if (!rsp.ok) {console.warn('[AUTOAI V10] Owner alert unavailable: HTTP_'+rsp.status);return false}
    return true
  } catch (e) {console.warn('[AUTOAI V10] Owner notification unavailable:',safeErr(e));return false}
}
async function readJSON(file, fallback) { try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch(e) { if (e.code !== 'ENOENT') console.warn('[AUTOAI V2] unreadable data', path.basename(file), safeErr(e)); return fallback } }
async function readState() {
  if (state) return state
  const stored = asObj(await readJSON(STATE, stateBlank()))
  state = { version: 2, chats: asObj(stored.chats), rules: asObj(stored.rules) }
  return state
}
async function readEnabled() { return asObj(await readJSON(SETTINGS, {})) }
async function readPrefs() { return asObj(await readJSON(PREFS, {})) }
// All instances of userbot accounts share one process and one settings file.
// Serialize read-modify-write to prevent two accounts from overwriting each other.
function mutatePrefs(mutator) {
  const next = prefsWriteQueue.catch(() => {}).then(async () => {
    const prefs = await readPrefs()
    const result = await mutator(prefs)
    await atomicJSON(PREFS, prefs)
    return result
  })
  prefsWriteQueue = next
  return next
}
async function setMode(owner, mode, presence) {
  if (!['voice','text'].includes(mode)) throw Error('Mode tidak dikenal')
  if (presence && !['offline','always','auto','away','available'].includes(presence)) throw Error('Jadwal tidak dikenal')
  const own=String(owner)
  const updated=await mutatePrefs(prefs => {
    prefs[own]={...asObj(prefs[own]),mode,presence:presence || prefs[own]?.presence || 'offline'}
    delete prefs[own].pending
    return {...prefs[own]}
  })
  await setEnabled(own,true)
  return updated
}
async function startSelection(owner) {
  const own=String(owner)
  const token=randomUUID().replace(/-/g,'').slice(0,9)
  await mutatePrefs(prefs => { prefs[own]={...asObj(prefs[own]),pending:{token,mode:null,until:Date.now()+PENDING_MS}} })
  return token
}
export async function selectAutoAiStep(owner, token, stage, option) {
  const own=String(owner)
  const result=await mutatePrefs(prefs => {
    const pref=asObj(prefs[own])
    const pending=asObj(pref.pending)
    if (!pending.token || pending.token!==token || Date.now()>Number(pending.until||0)) throw Error('PILIHAN_EXPIRED')
    if (stage==='m' && ['v','t'].includes(option)) {
      pref.pending={...pending,mode:option==='v'?'voice':'text'}
      prefs[own]=pref
      return {next:'presence',mode:pref.pending.mode}
    }
    if (stage==='p' && ['o','a'].includes(option)) {
      if (!['voice','text'].includes(pending.mode)) throw Error('PILIH_MODE_DULU')
      const presence=option==='a'?'always':'offline'
      const mode=pending.mode
      prefs[own]={...pref,mode,presence}
      delete prefs[own].pending
      return {next:'done',mode,presence}
    }
    throw Error('PILIHAN_INVALID')
  })
  if (result.next==='done') await setEnabled(own,true)
  return result
}
// Backward compatible for any older V7 scripts calling mode setter directly.
export async function selectAutoAiMode(owner,mode){return setMode(owner,mode)}
async function setPresence(owner, presence) {
  if (!['auto','available','away','offline','always'].includes(presence)) throw Error('Presence invalid')
  await mutatePrefs(prefs => {
    const own=String(owner)
    prefs[own]={...asObj(prefs[own]),presence,mode:prefs[own]?.mode || 'text'}
    delete prefs[own].pending
  })
}
function noteOwnerActivity(id, message) {
  const own=String(id||'')
  const key=kfor({id:own},message?.chat?.id)
  if (!own || busyChats.has(key) || (suppressedOutgoingChats.get(key)||0)>Date.now()) return
  lastOutgoing.set(own,Date.now())
}
export function ownerActivityForTest(id,msg) { noteOwnerActivity(id,msg) }
function isOwnerAvailable(id, preference, idleMs=IDLE_MS_DEFAULT) {
  if (preference?.presence==='available') return true // manual pause
  if (preference?.presence==='away' || preference?.presence==='always') return false
  // This is ACTIVITY-based, not actual Telegram presence. Other devices' outgoing
  // messages are visible to an active userbot, but merely opening the app is not.
  return Date.now()-Math.max(processStarted,lastOutgoing.get(String(id)) || 0) < idleMs
}

async function atomicJSON(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`
  try { await fs.writeFile(tmp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 }); await fs.rename(tmp, file) }
  catch (err) { await fs.rm(tmp, { force: true }).catch(() => {}); throw err }
}
async function persist() {
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    const data = await readState()
    const cutoff = today() - MAX_DAYS * 86400_000
    for (const [key, v] of Object.entries(data.chats)) if ((v?.updated || 0) < cutoff) delete data.chats[key]
    const keys = Object.keys(data.chats).sort((a, b) => (data.chats[b]?.updated || 0) - (data.chats[a]?.updated || 0))
    for (const key of keys.slice(MAX_PEERS)) delete data.chats[key]
    await atomicJSON(STATE, data)
  })
  return writeQueue
}
async function setEnabled(id, val) {
  const next=enabledWriteQueue.catch(()=>{}).then(async()=> {
    const s=await readEnabled()
    s[String(id)]=Boolean(val)
    await atomicJSON(SETTINGS,s)
  })
  enabledWriteQueue=next
  return next
}
function inDM(msg) {
  if (!msg?.chat || msg.out || msg.isOutgoing || msg.isSelf || msg.isService) return false
  const ch = msg.chat
  if (ch.isGroup || ch.isSupergroup || ch.isChannel || msg.isChannelPost) return false
  const kind = low(ch.type || ch.chatType || ch.kind)
  if (kind) return ['user', 'private', 'direct', 'pm'].includes(kind)
  return ch.isPrivate === true || ch.isUser === true
}
function msgSender(msg) { return msg?.sender?.id || msg?.from?.id || msg?.senderId || msg?.fromId }
function messageText(msg) { return norm(msg?.text || msg?.caption || '') }
function isSecret(t) { return /\b(?:otp|one.time password|password|kata sandi|seed phrase|private key|cvv|kode verifikasi)\b/i.test(t) }
function serializeChat(key, action) {
  const prev = queue.get(key) || Promise.resolve()
  const next = prev.catch(() => {}).then(action)
  queue.set(key, next)
  void next.finally(() => { if (queue.get(key) === next) queue.delete(key) }).catch(() => {})
  return next
}
// Shared resource pool across all Meymell userbot accounts (e.g. 50 users).
// On sustained TTS overload, voice waits in its own queue; failures switch to the unchanged AI text.
function pool(limit, maxPending) {
  let active=0
  const waiting=[]
  const acquire=(waitMs)=>new Promise((resolve,reject)=>{
    const release=()=>{
      const item=waiting.shift()
      if (item) {clearTimeout(item.timer);item.resolve(release)}
      else active=Math.max(0,active-1)
    }
    if (active < limit && !waiting.length) {active++;resolve(release);return}
    if (waiting.length>=maxPending) {reject(Error('POOL_BUSY'));return}
    const item={resolve, reject, timer:null}
    item.timer=setTimeout(()=>{
      const i=waiting.indexOf(item)
      if(i>=0)waiting.splice(i,1)
      reject(Error('POOL_WAIT_TIMEOUT'))
    },waitMs)
    item.timer.unref?.()
    waiting.push(item)
  })
  return {async run(fn, waitMs){const release=await acquire(waitMs);try{return await fn()}finally{release()}}, stats:()=>({active,waiting:waiting.length})}
}
const aiPool=pool(6,140)
const voicePool=pool(2,80)
function dedup(key, mid) {
  if (!mid) return false
  const flag = `${key}:${mid}`
  if (processed.has(flag)) return true
  processed.set(flag, today())
  if (processed.size > 500) for (const [k, v] of processed) if (v < today() - 15 * 60_000) processed.delete(k)
  return false
}
function trimmedHistory(key) { const messages = asObj(state?.chats)[key]?.messages; return Array.isArray(messages) ? messages.filter(v => ['user','assistant'].includes(v?.role) && typeof v?.content === 'string').slice(-MAX_HISTORY) : [] }
function lastSavedRule(owner, rid) { return (state?.rules?.[owner] || []).find(r => r.id === rid) }
// Rich harus dikirim dari akun userbot lewat inline result, bukan Guest Mode.
// Rich "live draft" bot tidak bisa menjaga identitas pengirim akun userbot,
// sehingga V3 mengirim satu hasil Rich lengkap tanpa animasi/teks loading.
const escapeHTML = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
// Markdown ringan -> tag Telegram Rich yang aman; sumber selalu di-escape dahulu.
function inlineMarkup(value) {
  return escapeHTML(value)
    .replace(/`([^`\n]{1,160})`/g,'<code>$1</code>')
    .replace(/\*\*([^*\n]{1,180})\*\*/g,'<b>$1</b>')
    .replace(/\*([^*\n]{1,160})\*/g,'<i>$1</i>')
}
function inlineRich(text) {
  const input = limitText(text, MAX_OUTPUT).replace(/\r\n?/g,'\n').trim()
  const lines = input.split('\n')
  const blocks = []
  let paragraph = []
  const flush = () => { if (paragraph.length) { blocks.push(`<p>${inlineMarkup(paragraph.join(' '))}</p>`); paragraph=[] } }
  for (let i=0; i<lines.length; i++) {
    const line = lines[i].trim()
    if (!line) {flush();continue}
    // Markdown table -> native rich table. Strict simple row limit, no arbitrary HTML.
    if (line.includes('|') && i+1 < lines.length && /^\|?\s*[:\-]+\s*(?:\|\s*[:\-]+\s*)+\|?$/.test(lines[i+1].trim())) {
      const split = row => row.replace(/^\||\|$/g,'').split('|').map(x=>x.trim()).slice(0,5)
      const headers=split(line)
      if (headers.length>=2) {
        flush(); i++
        const rows=[]
        while (i+1 < lines.length && lines[i+1].includes('|') && rows.length < 8) rows.push(split(lines[++i]))
        blocks.push('<table bordered striped><tr>'+headers.map(h=>`<th>${inlineMarkup(h)}</th>`).join('')+'</tr>'+rows.map(row=>'<tr>'+headers.map((_,j)=>`<td>${inlineMarkup(row[j]||'-')}</td>`).join('')+'</tr>').join('')+'</table>')
        continue
      }
    }
    const head=line.match(/^#{1,3}\s+(.+)$/)
    if (head) { flush(); blocks.push(`<h2>${inlineMarkup(head[1])}</h2>`);continue }
    if (/^[^.!?]{3,70}:$/.test(line)) { flush(); blocks.push(`<h3>${inlineMarkup(line)}</h3>`);continue }
    if (/^(?:[-*•]\s+|\d+[.)]\s+)/.test(line)) { flush();blocks.push(`<p>${inlineMarkup(line)}</p>`); continue }
    if (line.startsWith('> ')) { flush();blocks.push(`<blockquote>${inlineMarkup(line.slice(2))}</blockquote>`);continue }
    paragraph.push(line)
  }
  flush()
  // No model label, provider, footer, signature, or spinner.
  return blocks.join('\n') || `<p>${inlineMarkup(input || 'Ada yang bisa kubantu?')}</p>`
}
function basicHtml(text) {
  return inlineRich(text)
    .replace(/<h[23]>/g,'<b>').replace(/<\/h[23]>/g,'</b>\n')
    .replace(/<p>/g,'').replace(/<\/p>/g,'\n')
    .replace(/<table[^>]*>/g,'').replace(/<\/table>/g,'').replace(/<tr>/g,'').replace(/<\/tr>/g,'\n')
    .replace(/<th>/g,'<b>').replace(/<\/th>/g,'</b>: ')
    .replace(/<td>/g,'').replace(/<\/td>/g,'  ')
    .trim()
}
// TEXT retains the model's detailed answer. Telegram limits individual messages,
// not entire replies, so split at paragraph/sentence/word boundaries if necessary.
function splitTextMessages(text, limit=MAX_OUTPUT) {
  let remaining=String(text ?? '').replace(/\r\n?/g,'\n').trim()
  if(!remaining)return []
  const pieces=[]
  while(remaining.length>limit && pieces.length<MAX_TEXT_PARTS-1) {
    const view=remaining.slice(0,limit+1)
    const places=[view.lastIndexOf('\n\n'),view.lastIndexOf('\n'),view.lastIndexOf('. '),view.lastIndexOf(' ')]
    const cut=places.find(x=>x>=Math.floor(limit*.45)) ?? limit
    const boundary=cut>=limit ? limit : cut+(view.slice(cut,cut+2)==='\n\n'?2:view[cut]==='\n'?1:view.slice(cut,cut+2)==='. '?2:1)
    pieces.push(remaining.slice(0,boundary).trim())
    remaining=remaining.slice(boundary).trimStart()
  }
  if (remaining) pieces.push(remaining.slice(0,limit))
  return pieces.filter(Boolean)
}
async function sendFormatted(ctx, text) {
  const {client,msg,self,manager}=ctx
  const chunks=splitTextMessages(text)
  let method=''
  for (const chunk of chunks) {
    const html=inlineRich(chunk)
    let delivered=false
    if (manager && typeof manager._sendInlineBotResult === 'function' && self?.id) {
      const key=createRichPayload(self.id,{html,title:'Pesan',description:'Balasan pesan'})
      try {
        await manager._sendInlineBotResult(client,msg,`ubrich:${key}`,{replyToMessageId:msg.id})
        delivered=true;method='rich-inline'
      } catch(err) { console.warn('[AUTOAI V15] Inline Rich fallback:',safeErr(err)) }
      finally {deleteRichPayload(key)}
    }
    if(delivered)continue
    try {
      await client.sendText(msg.chat.id,basicHtml(chunk),{replyTo:msg.id,parseMode:'html'})
      method='telegram-html'
    } catch(err) {
      console.warn('[AUTOAI V15] HTML fallback:',safeErr(err))
      await client.sendText(msg.chat.id,chunk,{replyTo:msg.id})
      method='telegram-text'
    }
  }
  return method
}
async function plain(ctx, text) { return ctx.client.sendText(ctx.msg.chat.id, String(text), { replyTo: ctx.msg.id }) }
// Only VOICE delivery is optional; the model answer remains unchanged for both paths.
// No "suara tidak tersedia" or fallback announcement is sent to the chat.
async function deliverWithFallback(ctx, mode, text, sendVoice=sendVoiceAnswer, sendText=sendFormatted) {
  if (mode !== 'voice') return sendText(ctx,text)
  const suitability=await voiceSuitability(text)
  if (!suitability.ok) return sendText(ctx,text)
  try {
    await sendVoice(ctx,suitability.speech)
    return 'voice'
  } catch (err) {
    console.warn('[AUTOAI V15] Nahida unavailable, sending original TEXT:',safeErr(err))
    return sendText(ctx,text)
  }
}
async function sendAnswer(ctx, mode, text) { return deliverWithFallback(ctx,mode,text) }

// Small, natural owner acknowledgement. Inline Rich is sent by the userbot
// account; it does not use Guest Mode. Native Telegram HTML is the fallback.
// No h1/h2/h3: these make acknowledgements needlessly large.
function ruleSavedAckMarkup(self, rule) {
  const display = escapeHTML(ownerName(self))
  const topic = escapeHTML(short(rule?.phrase || 'pesan tadi', 120))
  const code = escapeHTML(String(rule?.id || '').slice(0, 8))
  const count = Math.max(1, Number(rule?.archive?.ids?.length || 1))
  const subject = count > 1 ? 'pesan-pesan yang Kakak pilih' : 'pesan yang Kakak pilih'
  return [
    `<p>${premiumEmoji('check')} <b>Siap, Kak!</b> Aku <b>${display}</b>, sudah kusimpan ${subject}.</p>`,
    `<p>Aku akan mengingat instruksi tentang <b>${topic}</b>. Kalau nanti ada yang meminta topik itu lewat chat pribadi, aku akan meneruskan pesan yang tadi Kakak pilih.</p>`,
    `<blockquote><i>Kalau mau dibatalkan, cukup balas pesan ini dengan “${brandCmd()} gak jadi, hapus ini”.</i>\n<code>ID aturan: ${code}</code></blockquote>`
  ].join('\n')
}
function ruleSavedAckBasicHtml(html) {
  // Ordinary Telegram messages have no adjustable smaller font; use normal
  // paragraph typography with bold/italic/blockquote (no Rich headings).
  return String(html)
    .replace(/<tg-emoji\b[^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
    .replace(/<p>/g, '').replace(/<\/p>/g, '\n\n')
    .trim()
}
async function sendRuleSavedAck(ctx, rule) {
  const { self, client, msg, manager } = ctx
  const richHtml = ruleSavedAckMarkup(self, rule)
  // Bot inline does not impersonate a third-party sender: the userbot sends
  // the resulting message from its own MTProto session.
  if (manager && typeof manager._sendInlineBotResult === 'function' && self?.id) {
    const key = createRichPayload(self.id, {
      html: richHtml,
      title: `${ownerName(self)} — Aturan Disimpan`,
      description: 'Instruksi dari owner sudah disimpan'
    })
    try {
      await manager._sendInlineBotResult(client, msg, `ubrich:${key}`, {replyToMessageId:msg.id})
      return {via:'rich-inline', id:0}
    } catch (err) {
      console.warn('[AUTOAI V5] Save acknowledgement Rich fallback:', safeErr(err))
    } finally {
      deleteRichPayload(key)
    }
  }
  try {
    const m = await client.sendText(msg.chat.id, ruleSavedAckBasicHtml(richHtml), {replyTo:msg.id, parseMode:'html'})
    return {via:'telegram-html', id:Number(m?.id || 0)}
  } catch (err) {
    console.warn('[AUTOAI V5] Save acknowledgement HTML fallback:', safeErr(err))
    const fallback = `Siap, Kak! Aku ${ownerName(self)}, sudah kusimpan pesan tadi. Kalau ada yang meminta ${rule.phrase}, aku akan meneruskannya.\nID aturan: ${String(rule.id).slice(0,8)}`
    const m = await client.sendText(msg.chat.id, fallback, {replyTo:msg.id})
    return {via:'telegram-text', id:Number(m?.id || 0)}
  }
}

// Telegram voice-note delivery, using the same Nahida source as tts.js.
function safePublicAddress(address) {
  const ip=net.isIP(address)
  if (ip===4) {
    const [a,b]=address.split('.').map(Number)
    return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a===192&&b===0)
  }
  if(ip===6) return !(/^(::1|::|fe80:|fc|fd|ff)/i.test(address)||address.startsWith('::ffff:'))
  return false
}
async function assertPublicUrl(raw) {
  const u=new URL(raw)
  if (u.protocol!=='https:' || u.username || u.password || u.port && u.port!=='443') throw Error('TTS_URL_REJECTED')
  const addresses=await lookup(u.hostname,{all:true})
  if (!addresses.length || !addresses.every(x=>safePublicAddress(x.address))) throw Error('TTS_PRIVATE_ADDRESS_REJECTED')
  return u
}
async function safeFetch(raw, opts={}) {
  let url=raw
  for(let i=0;i<4;i++) {
    await assertPublicUrl(url)
    const response=await fetch(url,{...opts,redirect:'manual',signal:AbortSignal.timeout(30000)})
    if([301,302,303,307,308].includes(response.status)) {
      const dest=response.headers.get('location')
      if(!dest) throw Error('TTS_REDIRECT_INVALID')
      url=new URL(dest,url).toString()
      continue
    }
    return response
  }
  throw Error('TTS_TOO_MANY_REDIRECTS')
}
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms))
const isTransient = err => /(?:TIMEOUT|FETCH|NETWORK|ECONN|EAI_AGAIN|HTTP_429|HTTP_5\d\d|TTS_AUDIO_HTTP_5\d\d)/i.test(safeErr(err))
async function retryTransient(work, attempts=2) {
  let error
  for(let i=0;i<attempts;i++){
    try { return await work() }
    catch(e){ error=e; if(i===attempts-1||!isTransient(e))break;await delay(350+250*i) }
  }
  throw error
}
async function getNahida(text) {
  return retryTransient(async()=>{
    const url=new URL(TTS_URL)
    url.searchParams.set('text',text)
    const res=await safeFetch(url.toString(),{headers:{Accept:'application/json','Cache-Control':'no-cache'}})
    if(!res.ok) { if(isLimitStatus(res.status)) void alertOwner('Nahida TTS',res.status); throw Error('TTS_HTTP_'+res.status) }
    let json
    try { json=await res.json() } catch { throw Error('TTS_INVALID_JSON') }
    if(json?.status === false) throw Error('TTS_NO_SUCCESS')
    const voices=Array.isArray(json?.result)?json.result:[]
    const nahida=voices.find(v=>!v?.error && /nahida/i.test([v?.model,v?.voice_name,v?.voiceName,v?.voice_id,v?.name].join(' ')) && /^https:\/\//i.test(String(v?.url||'')))
    if (!nahida) throw Error('SUARA_NAHIDA_TIDAK_TERSEDIA')
    return nahida.url
  })
}
async function limitedDownload(url) {
  return retryTransient(async()=>{
    const res=await safeFetch(url)
    if(!res.ok) { if(isLimitStatus(res.status)) void alertOwner('Nahida audio',res.status); throw Error('TTS_AUDIO_HTTP_'+res.status) }
    if(Number(res.headers.get('content-length'))>MAX_TTS_AUDIO) throw Error('TTS_AUDIO_TOO_LARGE')
    let size=0;const chunks=[]
    for await(const chunk of res.body||[]) {
      size+=chunk.length
      if(size>MAX_TTS_AUDIO) {await res.body?.cancel?.().catch(()=>{}); throw Error('TTS_AUDIO_TOO_LARGE')}
      chunks.push(Buffer.from(chunk))
    }
    if(size<80) throw Error('TTS_AUDIO_EMPTY')
    return Buffer.concat(chunks)
  })
}
async function ffmpegPath() {
  if(process.env.FFMPEG_PATH)return process.env.FFMPEG_PATH
  try { return (await import('ffmpeg-static')).default || 'ffmpeg' } catch { return 'ffmpeg' }
}
// Sentence-aware chunking without dropping the remainder of long replies.
function splitSpeech(answer) {
  const text=String(answer||'').replace(/\s+/g,' ').trim()
  if(text.length>MAX_VOICE_CHARS)throw Error('VOICE_TOO_LONG')
  if (!text) return []
  const sentences=text.match(/[^.!?。！？]+[.!?。！？]*|\S+/g) || [text]
  const chunks=[]
  let current=''
  for (const sentence of sentences) {
    let remaining=sentence.trim()
    if (!remaining) continue
    while(remaining.length) {
      let space=TTS_CHUNK_CHARS-current.length-(current?1:0)
      if(space<=0) {chunks.push(current);current='';space=TTS_CHUNK_CHARS}
      if(remaining.length<=space) {current += (current?' ':'')+remaining;remaining='';break}
      let cut=remaining.lastIndexOf(' ',space)
      if(cut<Math.floor(space*.35))cut=space
      current+=(current?' ':'')+remaining.slice(0,cut).trim()
      remaining=remaining.slice(cut).trim()
      if(current){chunks.push(current);current=''}
      if(chunks.length>=TTS_MAX_PARTS)break
    }
    if(chunks.length>=TTS_MAX_PARTS)break
  }
  if(current && chunks.length<TTS_MAX_PARTS)chunks.push(current)
  return chunks
}
async function encodeVoice(parts) {
  if (!Array.isArray(parts)) parts=[parts]
  if (!parts.length || parts.some(b=> !Buffer.isBuffer(b) || b.length<80)) throw Error('VOICE_PART_INVALID')
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'celine-nahida-'))
  const output=path.join(dir,'speech-out.ogg')
  try {
    const inputs=[]
    for(let i=0;i<parts.length;i++) {
      const source=path.join(dir,`speech-${i}.bin`)
      await fs.writeFile(source,parts[i])
      inputs.push('-i',source)
    }
    const labels=parts.map((_,i)=>`[a${i}]`).join('')
    const {voiceSpeed}=await liveConfig()
    const graph=parts.map((_,i)=>`[${i}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono[a${i}]`).join(';')+`;${labels}concat=n=${parts.length}:v=0:a=1,atempo=${voiceSpeed.toFixed(2)}[out]`
    const bin=await ffmpegPath()
    await new Promise((resolve,reject)=>{
      const child=spawn(bin,['-nostdin','-hide_banner','-loglevel','error','-threads','1','-y',...inputs,'-filter_complex',graph,'-map','[out]','-ac','1','-ar','48000','-c:a','libopus','-b:a','32k','-application','voip',output],{stdio:['ignore','ignore','pipe']})
      let stderr='';let settled=false
      const finish=(err)=>{if(settled)return;settled=true;clearTimeout(timer);err?reject(err):resolve()}
      const timer=setTimeout(()=>{child.kill('SIGKILL');finish(Error('VOICE_FFMPEG_TIMEOUT'))},90000)
      timer.unref?.()
      child.stderr.on('data',b=>{stderr=(stderr+String(b)).slice(-1000)})
      child.on('error',finish)
      child.on('close',code=>finish(code===0?null:Error('VOICE_FFMPEG_'+code+': '+stderr.slice(-100))))
    })
    const bytes=await fs.readFile(output)
    if(bytes.length<100 || !bytes.subarray(0,4).equals(Buffer.from('OggS'))) throw Error('VOICE_OGG_INVALID')
    if(bytes.length>MAX_TTS_AUDIO)throw Error('VOICE_OUTPUT_TOO_LARGE')
    return bytes
  } finally {await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}
}
// Voice preparation only strips characters that TTS cannot sensibly speak.
// Never summarize, rewrite or truncate the AI's answer. If the reply contains
// code/tables or exceeds the TTS budget, deliver the original model TEXT.
function cleanVoiceText(text) {
  return String(text ?? '')
    .replace(/<(?:think|analysis)[^>]*>[\s\S]*?<\/(?:think|analysis)>/gi,' ')
    .replace(/\[([^\]]+)\]\(https?:\/\/[^)]*\)/g,'$1')
    .replace(/https?:\/\/\S+/gi,'tautan')
    .replace(/<[^>]+>/g,' ')
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{Regional_Indicator}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}]/gu,' ')
    .replace(/(?:^|\n)\s*(?:[-*•]|\d{1,2}[.)])\s+/g,' ')
    .replace(/[\*_#`>|~^={}\[\]\\]/g,' ')
    .replace(/[\u200b-\u200f\u2060\ufeff]/g,' ')
    .replace(/\s+/g,' ')
    .trim()
}
async function voiceSuitability(answer) {
  const original=String(answer ?? '').trim()
  if (!original) return {ok:false,reason:'empty'}
  // Code, data tables and multiple URLs are easier to understand as TEXT.
  if (/```|<pre\b|<code\b|(?:^|\n)\s*\|.*\|/i.test(original)) return {ok:false,reason:'structured'}
  const urls=original.match(/https?:\/\/\S+/gi)||[]
  if(urls.length>1) return {ok:false,reason:'links'}
  const speech=cleanVoiceText(original)
  const cfg=await liveConfig()
  if (!speech || speech.length>cfg.ttsMaxChars || speech.length>MAX_VOICE_CHARS) return {ok:false,reason:'length'}
  // Emoji-only replies or mostly-unpronounceable symbols should go as TEXT.
  if (!/[\p{L}\p{N}]/u.test(speech)) return {ok:false,reason:'unpronounceable'}
  const parts=splitSpeech(speech)
  if (!parts.length || parts.length>TTS_MAX_PARTS || parts.join(' ').length!==speech.length) return {ok:false,reason:'unsupported'}
  return {ok:true,speech}
}
async function sendVoiceAnswer(ctx, text) {
  // Text has passed the voice suitability gate; no model-side rewriting.
  const parts=splitSpeech(text)
  if(!parts.length)throw Error('TTS_EMPTY_TEXT')
  return voicePool.run(async()=>{
    // Retry VOICE creation, not Telegram sending (re-sending after ambiguous
    // network timeout may duplicate a delivered VN).
    let ogg
    let last
    for(let attempt=0;attempt<3;attempt++) {
      try {
        const audio=[]
        let totalBytes=0
        for(const part of parts){
          const url=await getNahida(part)
          const bytes=await limitedDownload(url)
          totalBytes+=bytes.length
          if(totalBytes>MAX_VOICE_TOTAL_BYTES)throw Error('VOICE_INPUT_TOO_LARGE')
          audio.push(bytes)
        }
        ogg=await encodeVoice(audio)
        break
      } catch(e) {
        last=e
        console.warn('[AUTOAI V15] Percobaan suara Nahida',attempt+1,'gagal:',safeErr(e))
        if(attempt<2)await delay(900*(attempt+1))
      }
    }
    if(!ogg)throw last || Error('VOICE_UNAVAILABLE')
    if(typeof ctx.client.setTyping==='function')await ctx.client.setTyping({peerId:ctx.msg.chat.id,status:'upload_voice'}).catch(()=>{})
    // Single Telegram voice note with no caption; failure propagates to Rich TEXT fallback.
    await ctx.client.sendMedia(ctx.msg.chat.id,InputMedia.voice(ogg,{fileName:'nahida.ogg',fileMime:'audio/ogg'}),{replyTo:ctx.msg.id})
  },TTS_MAX_WAIT_MS)
}

async function callModel(model, messages, maxTokens = 950) {
  const cfg = await liveConfig()
  const key = cfg.key
  if (!key) throw Error('AUTOAI_API_KEY belum diatur')
  if (!model) throw Error('model_autoai belum diatur di .env')
  const url = cfg.endpoint
  if (!/^https:\/\//.test(url)) throw Error('AI API wajib HTTPS')
  const makeRequest = async minimal => {
    const payload = { model, messages, ...(!minimal ? { max_tokens: maxTokens, temperature: 0.65 } : {}) }
    const rsp = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(32000), headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) })
    const raw = (await rsp.text()).slice(0, 140000)
    if (!rsp.ok) { if(isLimitStatus(rsp.status,raw)) void alertOwner(model,rsp.status); const err = Error(`HTTP_${rsp.status}`); err.status = rsp.status; throw err }
    let json
    try { json = JSON.parse(raw) } catch { throw Error('AI_INVALID_JSON') }
    const c = json?.choices?.[0]?.message?.content
    const answer = typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => x?.text || '').join('\n') : ''
    if (!norm(answer)) throw Error('AI_EMPTY_ANSWER')
    return maxTokens > 300 ? limitText(answer, MAX_MODEL_OUTPUT) : norm(answer)
  }
  try { return await makeRequest(false) }
  catch (e) { if ([400, 422].includes(e.status)) return makeRequest(true); throw e }
}
async function runAI(messages, maxTokens=950, maxModels=4) {
  let last
  const models=(await liveConfig()).models.slice(0,maxModels)
  if (!models.length) throw Error('model_autoai belum diatur di .env')
  for (const model of models) {
    try { return { text: await aiPool.run(() => callModel(model, messages, maxTokens),AI_MAX_WAIT_MS), model } }
    catch(e) { last=e; if (/KEY|HTTPS/.test(norm(e.message))) break }
  }
  throw last || Error('AI_UNAVAILABLE')
}
const tokens = s => low(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)
const stop = new Set('kalau jika ada orang yang lagi sedang minta meminta nanya tanya bertanya cari nyari cariin tolong kirim kirimkan kasih berikan ini itu dong aku saya untuk tentang mengenai list daftar data informasi nya apakah bisa mau butuh pengen please'.split(' '))
const synonyms = new Map([['qris','qr'],['barcode','qr'],['kodeqr','qr'],['pricelist','harga'],['price','harga'],['tarif','harga'],['biaya','harga'],['payment','pembayaran'],['bayar','pembayaran'],['rekening','pembayaran'],['list','daftar']])
function normalizedTerms(s) { return [...new Set(tokens(s).filter(t=> !stop.has(t)).map(t => synonyms.get(t) || t))] }
function parseRuleInstruction(t) {
  // Supported: "celine kalau ada orang minta list harga userbot kirim ini" (reply to content)
  const x = norm(t).replace(new RegExp('^\\.?(?:' + brandCmd() + '|meymell|meyemll|celine)\\b\\s*', 'i'), '')
  if (!/\b(kalau|jika)\b/i.test(x)) return null
  const m = x.match(/(?:kalau|jika)\s+(?:ada\s+)?(?:orang|user|pengguna|seseorang)?\s*(?:yang\s+)?(?:minta|nanya|nyari|cari|bertanya|tanya|butuh|pengen|meminta|menanyakan)?\s*(.+?)(?:\s+(?:tolong\s+)?(?:kirim|kasih|berikan|balas|jawab|send)\b.*)?$/i)
  if (!m) return null
  const phrase = norm(m[1]).replace(/[.,!]+$/, '')
  const terms = normalizedTerms(phrase)
  if (!terms.length) return null
  return { phrase: phrase.slice(0,120), terms: terms.slice(0, 12) }
}
function matchRule(text, rules) {
  const input = normalizedTerms(text)
  const inputSet = new Set(input)
  const scored = []
  for (const rule of rules) {
    const terms = Array.isArray(rule.terms) ? rule.terms : []
    if (!terms.length) continue
    const hits = terms.filter(t => inputSet.has(t)).length
    // Require all significant key terms for longer topics, avoid unintended content leaks.
    const score = hits / terms.length
    if ((terms.length <= 2 && hits === terms.length) || (terms.length > 2 && hits >= 2 && score >= 0.70)) scored.push({ rule, score, hits })
  }
  scored.sort((a,b) => b.score - a.score || b.hits - a.hits)
  return scored[0]?.rule || null
}
function mediaInfo(msg) {
  const media = msg?.media
  if (!media) return null
  if (msg?.isProtected || msg?.hasProtectedContent || msg?.isSelfDestructing || media?.ttlSeconds) return null
  const mt = low(media.type || '')
  const mime = low(media.mimeType || media.mime_type || '')
  let kind = null, ext = 'bin'
  if (mt.includes('photo') || mime.startsWith('image/')) { kind='photo'; ext = mime.includes('png') ? 'png' : 'jpg' }
  else if (mt.includes('video') || mime.startsWith('video/')) { kind='video'; ext='mp4' }
  else if (mt.includes('document') || mime === 'application/pdf') { kind='document'; ext= mime.includes('pdf') ? 'pdf' : 'bin' }
  else return null
  return { kind, ext, mime: mime || (kind === 'photo' ? 'image/jpeg' : kind==='video' ? 'video/mp4' : 'application/octet-stream') }
}
// Rules V4: simpan salinan native Telegram, bukan hanya binary foto/teks.
// Persist referensi Saved Messages agar survive restart, dan pertahankan aturan V2 lama.
function normalizeSent(value) {
  return (Array.isArray(value) ? value : [value]).flatMap(x => Array.isArray(x) ? x : [x])
    .filter(x => x && Number(x.id) > 0)
}
async function getReplyGroup(client, msg) {
  const replied = await client.getReplyTo(msg).catch(() => null)
  if (!replied) return []
  if (replied.isProtected || replied.hasProtectedContent || replied.isSelfDestructing) throw Error('Pesan terlindungi/timer tidak boleh disalin')
  try {
    const group = await client.getMessageGroup(replied)
    if (Array.isArray(group) && group.length > 1) {
      const rows = group.filter(Boolean).slice(0, MAX_ALBUM).sort((a,b)=>Number(a.id)-Number(b.id))
      if (rows.some(x => x.isProtected || x.hasProtectedContent || x.isSelfDestructing)) throw Error('Album terlindungi')
      return rows
    }
  } catch (e) { if (/terlindungi/i.test(String(e?.message))) throw e }
  return [replied]
}
async function archiveOriginal(client, self, messages) {
  const owner = Number(self?.id)
  if (!owner || !messages.length) throw Error('Pesan sumber tidak ditemukan')
  const archived = []
  for (const message of messages) {
    let got = []
    // Forward native lebih setia ke pesan asli (media, entities, emoji).
    try { got = normalizeSent(await client.forwardMessages({ messages: [message], toChatId: owner })) }
    catch (e) { console.warn('[AUTOAI V4] archive forward:', safeErr(e)) }
    if (!got.length) {
      try { got = normalizeSent(await client.sendCopy({ message, toChatId: owner })) }
      catch (e) { console.warn('[AUTOAI V4] archive copy:',safeErr(e)) }
    }
    if (!got.length) throw Error('Tidak bisa mengarsip pesan sumber ke Pesan Tersimpan')
    archived.push(...got)
  }
  return {
    chatId: owner,
    ids: archived.map(x => Number(x.id)),
    sourceChatId: Number(messages[0].chat?.id || 0),
    sourceIds: messages.map(x => Number(x.id)).filter(Boolean),
    created: today()
  }
}
async function fetchArchived(ctx, archive) {
  const chatId=Number(archive?.chatId || 0)
  const ids=Array.isArray(archive?.ids) ? archive.ids.map(Number).filter(Number.isInteger) : []
  if (!chatId || !ids.length) throw Error('Referensi arsip tidak lengkap')
  const rows = normalizeSent(await ctx.client.getMessages(chatId,ids))
  if (!rows.length) throw Error('Pesan arsip tidak ditemukan; mungkin dihapus dari Pesan Tersimpan')
  return rows
}
async function clearArchived(client, rule) {
  // Hapus hanya ID arsip yang dibuat otomatis oleh modul ini, tidak menyentuh pesan sumber.
  const archive=rule?.archive
  if (!archive?.chatId || !archive?.ids?.length) return
  try {
    if (typeof client.deleteMessagesById === 'function') await client.deleteMessagesById(Number(archive.chatId),archive.ids,{revoke:true})
    else if (typeof client.deleteMessages === 'function') await client.deleteMessages(Number(archive.chatId),archive.ids,{revoke:true})
  } catch(e) { console.warn('[AUTOAI V4] archive cleanup:',safeErr(e)) }
}
async function removeStoredRule(client, own, rule) {
  const list = state.rules[own] || []
  const i = list.findIndex(x => x.id === rule?.id)
  if (i<0) return false
  list.splice(i,1)
  await persist()
  await clearArchived(client,rule)
  if (rule.media?.filename) await fs.rm(path.join(MEDIA_DIR,path.basename(rule.media.filename)),{force:true}).catch(()=>{})
  return true
}
async function ruleSend(ctx, rule) {
  if (rule.archive?.chatId && rule.archive?.ids?.length) {
    const rows=await fetchArchived(ctx,rule.archive)
    // Teruskan utuh (Telegram menentukan apakah keyboard bot dapat ikut).
    try {
      const sent = await ctx.client.forwardMessages({messages:rows,toChatId:ctx.msg.chat.id})
      if (normalizeSent(sent).length) return 'forwarded'
    } catch(e) { console.warn('[AUTOAI V4] send forward:',safeErr(e)) }
    // Jika forward dilarang, salin konten asli tanpa header forward.
    let count=0
    for (const message of rows) {
      const copied = await ctx.client.sendCopy({message,toChatId:ctx.msg.chat.id,...(count===0?{replyTo:ctx.msg.id}:{})})
      if (normalizeSent(copied).length) count++
    }
    if (count) return 'copied'
    throw Error('Tidak dapat meneruskan arsip pesan')
  }
  // Backward compatibility: aturan V2/V3 yang masih menyimpan file media lokal.
  const caption = limitText(rule.body || (rule.media ? 'Ini yang kamu minta.' : ''), 800)
  if (rule.media) {
    const filename = path.basename(rule.media.filename || '')
    const data = await fs.readFile(path.join(MEDIA_DIR, filename))
    const opts = { fileName: filename, fileMime: rule.media.mime }
    const type = rule.media.kind
    const input = type === 'photo' ? InputMedia.photo(data,opts) : type==='video' ? InputMedia.video(data,opts) : InputMedia.document(data,opts)
    await ctx.client.sendMedia(ctx.msg.chat.id, input, { caption: caption || undefined, replyTo: ctx.msg.id })
    return 'legacy-media'
  }
  await sendFormatted(ctx, caption)
  return 'legacy-text'
}
const deletes = /^(?:gak\s*jadi|ga\s*jadi|gajadi|gajasi|gajdi|nggak\s*jadi|ngga\s*jadi|batal(?:in|kan)?|hapus(?:kan)?|delete|remove|buang|jangan\s*jadi|jadi\s*hapus)\b/i
function isDeleteRequest(text) { return deletes.test(norm(text)) }
function chooseDeleteRule(text, list, ctx, replied) {
  const rules = Array.isArray(list) ? list : []
  const exact = norm(text).match(/(?:\bdel\b|\bhapus\b)\s+([a-f0-9]{8,36})\b/i)
  if (exact) return rules.find(r => r.id === exact[1] || r.id.startsWith(exact[1])) || null
  // Inline Rich tidak selalu memberikan ID pesan terbitan. Karena itu,
  // reply pada konfirmasi tetap bisa dicocokkan lewat ID aturan di isinya.
  if (replied) {
    const receipt = messageText(replied).match(/\bID\s+aturan\s*:\s*([a-f0-9]{8})\b/i)
    if (receipt) {
      const found = rules.filter(r => String(r.id).startsWith(receipt[1]))
      if (found.length === 1) return found[0]
    }
  }
  // Kalau reply ke instruksi saat menyimpan, balasan konfirmasi, atau pesan sumber asli, pakai referensi ID.
  if (replied?.id) {
    const refChat=String(replied.chat?.id || ctx.msg.chat?.id)
    const candidates = rules.filter(r => (String(r.ownerChatId)===refChat &&
      [r.ownerInstructionId,r.ownerConfirmId,...(r.archive?.sourceIds||[])].some(v => Number(v)===Number(replied.id))) ||
      (r.archive?.sourceChatId && String(r.archive.sourceChatId)===refChat && (r.archive.sourceIds||[]).includes(Number(replied.id))))
    if (candidates.length===1) return candidates[0]
  }
  const cleaned=norm(text).replace(deletes,'').replace(/\b(?:yang|tadi|itu|ini|saja|aja|deh|dong|aturan|rule|untuk|tentang|udah|sudah|tolong|aku|ini)\b/gi,' ').trim()
  if (cleaned) {
    const searchTerms=normalizedTerms(cleaned)
    const matches=rules.filter(r=> {
      const rt=normalizedTerms(r.phrase)
      return searchTerms.length>0 && searchTerms.every(t=>rt.includes(t))
    })
    if (matches.length===1) return matches[0]
    if (matches.length>1) return null
  }
  // "gak jadi ini hapus saja" hanya pilih aturan terakhir yang baru saja dibuat pada chat yang sama.
  if (/\b(?:tadi|ini|itu|barusan)\b/i.test(text)) {
    const recent=rules.filter(r=>String(r.ownerChatId)===String(ctx.msg.chat.id) &&
      nowMs(r.created) > today()-RECENT_DELETE_MS).sort((a,b)=>nowMs(b.created)-nowMs(a.created))
    if (recent.length===1) return recent[0]
  }
  return null
}
const nowMs = x => Number(x || 0)
async function handleOwner(ctx) {
  const { self, msg, client } = ctx
  if (!self?.id || !msg?.chat?.id) return
  if (msg?.sender?.id && String(msg.sender.id) !== ownerId(self)) return
  const full = norm(ctx.rawArgs || '')
  const [first] = full.split(/\s+/)
  const cmd = low(first)
  const own = ownerId(self)
  const data = await readState()
  data.rules[own] ||= []
  if (!full || cmd === 'help') return plain(ctx,
    `Reply pesan lalu: ${brandCmd()} kalau ada orang minta QR kirim ini\n`+
    `Hapus: ${brandCmd()} gak jadi yang tadi hapus saja (reply pesan tadi), ${brandCmd()} hapus harga, atau .${brandCmd()} del ID\n`+
    `Lihat: .${brandCmd()} rules | Hapus semua: .${brandCmd()} clear`)
  if (cmd === 'rules') return plain(ctx, data.rules[own].length ? 'Aturan aktif:\n'+data.rules[own].map(r=> `${r.id.slice(0,8)} — ${r.phrase}${r.archive ? ' [forward]' : r.media ? ' [media]' : ''}`).join('\n') : 'Belum ada aturan.')
  if (cmd === 'clear') {
    // Menghindari penghapusan total tak sengaja; butuh token konfirmasi eksplisit.
    if (low(full)!=='clear konfirmasi') return plain(ctx,`Hapus SEMUA aturan? Ketik .${brandCmd()} clear konfirmasi (tidak menghapus sesi chat).`)
    const previous=[...data.rules[own]]
    data.rules[own]=[]; await persist()
    for(const r of previous) { await clearArchived(client,r);if(r.media?.filename) await fs.rm(path.join(MEDIA_DIR,path.basename(r.media.filename)),{force:true}).catch(()=>{}) }
    return plain(ctx,`Berhasil menghapus ${previous.length} aturan milik akun ini.`)
  }
  const replied = await client.getReplyTo(msg).catch(()=>null)
  if (cmd === 'del' || isDeleteRequest(full)) {
    const target = chooseDeleteRule(cmd==='del' ? full : full, data.rules[own], ctx, replied)
    if (!target) return plain(ctx,`Aturan mana yang mau dihapus? Reply pesan sumber/instruksi sebelumnya atau ketik .${brandCmd()} del ID.\nLihat ID: .${brandCmd()} rules`)
    await removeStoredRule(client,own,target)
    return plain(ctx,'Aturan berhasil dihapus: '+target.phrase)
  }
  const parsed = parseRuleInstruction(full)
  if (!parsed) return plain(ctx,`Contoh: reply pesan asli, lalu ${brandCmd()} kalau ada orang minta list harga kirim ini`)
  if (data.rules[own].length>=MAX_RULES) return plain(ctx,'Maksimal 50 aturan. Hapus aturan lama terlebih dahulu.')
  let messages
  try {messages=await getReplyGroup(client,msg)}
  catch(e) {return plain(ctx,'Tidak bisa menyimpan pesan: '+safeErr(e))}
  if (!messages?.length) return plain(ctx,'Reply pesan asli yang ingin diteruskan (teks, foto, video, Rich, atau media lainnya).')
  let archive
  try {archive=await archiveOriginal(client,self,messages)}
  catch(e) {return plain(ctx,'Gagal mengarsip ke Pesan Tersimpan: '+safeErr(e))}
  const id=randomUUID()
  const body=limitText(messageText(messages[0]),2000)
  const item={id,phrase:parsed.phrase,terms:parsed.terms,body,archive,ownerChatId:Number(msg.chat.id),ownerInstructionId:Number(msg.id),created:today()}
  const existing=data.rules[own].find(r=>low(r.phrase)===low(item.phrase))
  if (existing) await removeStoredRule(client,own,existing)
  data.rules[own].push(item)
  await persist()
  const acknowledgement = await sendRuleSavedAck(ctx,item)
  if (acknowledgement?.id) { item.ownerConfirmId=Number(acknowledgement.id); await persist() }
  return acknowledgement
}
async function aiMatchRule(text, rules) {
  // Semantic fallback: only evaluate already topically overlapping rules.
  if (!rules.length) return null
  const bag = new Set(normalizedTerms(text))
  const candidates = rules.filter(r => r.terms?.some(t => bag.has(t))).slice(0, 8)
  if (!candidates.length) return null
  try {
    const request = [
      {role:'system', content:'Klasifikasikan apakah pesan pengguna secara jelas meminta salah satu topik berikut. Jangan menduga. Balas JSON persis {"id":"..." atau null,"confidence":0.0-1.0}. ID hanya boleh dari daftar. Jika tidak yakin, null.'},
      {role:'user', content:JSON.stringify({message:text.slice(0,1000), rules:candidates.map(r=>({id:r.id,topic:r.phrase}))})}
    ]
    const res = (await runAI(request, 120)).text
    const candidate = JSON.parse(res.replace(/^```(?:json)?/,'').replace(/```$/,'').trim())
    if (Number(candidate?.confidence) >= 0.86 && candidates.some(r=>r.id === candidate.id)) return candidates.find(r=>r.id===candidate.id)
  } catch (err) { console.warn('[AUTOAI V2] rule matcher fallback:',safeErr(err)) }
  return null
}
async function incoming(ctx) {
  const { msg, self, client } = ctx
  if (!inDM(msg) || !self?.id || msg?.sender?.isBot || msg?.from?.isBot || String(msgSender(msg))===ownerId(self)) return
  if (!(await readEnabled())[ownerId(self)]) return
  const prefs=await readPrefs()
  const pref=asObj(prefs[ownerId(self)])
  if (isOwnerAvailable(ownerId(self),pref,(await liveConfig()).idleMs)) return
  const mode=pref.mode==='voice'?'voice':'text'
  const text = limitText(messageText(msg), MAX_INPUT)
  if (!text || /^[.!/#]/.test(text) || /^https?:\/\/\S+$/i.test(text)) return
  const key = kfor(self,msg.chat.id)
  if (dedup(key,msg.id)) return
  return serializeChat(key, async () => {
    const display = ownerName(self)
    // Recheck availability after queued messages: owner may have returned meanwhile.
    if (isOwnerAvailable(ownerId(self),pref,(await liveConfig()).idleMs)) return
    busyChats.add(key)
    let typing=false
    let ticker=null
    const typingAction=mode==='voice'?'record_voice':'typing'
    async function showTyping(status=typingAction) {
      if(typeof client.setTyping==='function')return client.setTyping({peerId:msg.chat.id,status})
      if(typeof client.sendTyping==='function')return client.sendTyping(msg.chat.id,status)
    }
    try {
      if(typeof client.setTyping==='function'||typeof client.sendTyping==='function') {
        await showTyping()
        typing=true
        // Telegram typing state expires; renew on an interval for long TTS.
        ticker=setInterval(()=>{showTyping().catch(()=>{})},4300)
        ticker.unref?.()
      }
    } catch(e) {console.warn('[AUTOAI V9] typing unavailable:',safeErr(e))}
    try {
    if (isSecret(text)) { await sendAnswer(ctx,mode,'Jangan kirim OTP atau kata sandi lewat chat ini.'); return }
    const stateNow = await readState()
    const ownerRules = stateNow.rules[ownerId(self)] || []
    const rule = matchRule(text, ownerRules) || await aiMatchRule(text, ownerRules)
    if (rule) {
      try { await ruleSend(ctx, rule); return }
      catch(e) { console.warn('[AUTOAI V2] rule media send:', safeErr(e)); /* proceed with AI */ }
    }
    const n = low(text).replace(/[.!?\s]+/g,'')
    const name = short(msg.sender?.firstName || msg.sender?.displayName || 'kamu',35)
    if (['p','ping','halo','hai','hi','assalamualaikum','assalamualaikumwrwb'].includes(n)) {
      await sendAnswer(ctx, mode, `Halo, ${name}! Aku ${display}. Ada yang ingin kamu tanyakan?`)
      return
    }
    const hist = trimmedHistory(key)
    // Use whichever OpenAI-compatible model the owner has configured in .env.
    // VOICE and TEXT use the SAME natural, uncompressed model response.
    const commonInstruction=`Kamu asisten pribadi untuk akun Telegram bernama ${display}. Pakai bahasa penanya, ingat riwayat DM, jawab jujur, akurat, alami, dan sesuai konteks. Jawab selengkap yang diperlukan sesuai pertanyaan pengguna; sertakan langkah atau contoh jika bermanfaat. Jangan mengaku telah melihat media atau melakukan aksi yang tidak benar-benar dilakukan. Jaga privasi. Jangan menyebut nama model, provider, kunci API atau token.`
    const system={role:'system',content:commonInstruction}
    let result
    try { result = await runAI([system,...hist.slice(-MAX_HISTORY),{role:'user',content:text}],2200) }
    catch(e) {
      console.warn('[AUTOAI V15] AI failed:',safeErr(e))
      // The model itself did not provide an answer. Use a normal error message
      // instead of wasting TTS quota synthesizing an error sentence.
      await client.sendText(msg.chat.id,'Maaf, sekarang aku belum bisa menjawab. Coba lagi nanti ya.',{replyTo:msg.id})
      return
    }
    // Send first, then save what the contact actually received (or only their question if it failed).
    const introduced = Boolean(stateNow.chats[key]?.introduced)
    const responseText = result.text
    // Save the model's original answer regardless of whether it arrived as VN or TEXT.
    // If neither format is delivered, do not invent an assistant response in memory.
    let delivered=false
    try {await sendAnswer(ctx,mode,responseText); delivered=true}
    catch(err) {
      console.warn('[AUTOAI V15] Gagal mengirim jawaban:',safeErr(err))
      // sendFormatted already retries HTML and plain text for each part; avoid repeating an entire reply if part 2 failed.
    }
    stateNow.chats[key] = { updated:today(), introduced:introduced || delivered,
      messages:[...hist,{role:'user',content:text},...(delivered?[{role:'assistant',content:limitText(responseText,MAX_TEXT_HISTORY)}]:[])].slice(-MAX_HISTORY) }
    await persist()
    } finally {
      suppressedOutgoingChats.set(key,Date.now()+7000)
      if (suppressedOutgoingChats.size>500) for(const [k,v] of suppressedOutgoingChats) if(v<=Date.now()) suppressedOutgoingChats.delete(k)
      busyChats.delete(key)
      if (ticker) clearInterval(ticker)
      if (typing) await showTyping('cancel').catch(()=>{})
    }
  }).catch(e => console.warn('[AUTOAI V6] incoming:',safeErr(e)))
}
export default function register({registry}) {
  globalThis.__celineAutoAiOwnerActivity = noteOwnerActivity
  if (!registry.get('autoai')) registry.register('autoai', async ctx => {
    const cmd = low(ctx.rawArgs || '')
    const own = ownerId(ctx.self)
    if (!own) return
    if (cmd==='on') {
      const cfg = await liveConfig()
      if (!cfg.key) return plain(ctx,'AUTOAI_API_KEY belum dikonfigurasi dalam .env.')
      if (!cfg.models.length) return plain(ctx,'model_autoai belum dikonfigurasi dalam .env. Isi dengan ID model dari provider AI kamu.')
      const token=await startSelection(own)
      const markup={inline_keyboard:[[ 
        {text:'🎙 VERSI VOICE',callback_data:`aa8:${own}:${token}:m:v`},
        {text:'📝 VERSI TEXT',callback_data:`aa8:${own}:${token}:m:t`}
      ]]}
      if (ctx.manager?._sendInlineBotResult && ctx.manager.controlBotUsername) {
        const key=createRichPayload(own,{html:'<p><b>AutoAI • Pengaturan 1/2</b></p><p>Pilih VOICE Nahida atau TEXT Rich. Setelah ini pilih kapan AutoAI aktif.</p>',title:'AutoAI ' + brandName(),replyMarkup:markup})
        try { await ctx.manager._sendInlineBotResult(ctx.client,ctx.msg,`ubrich:${key}`,{replyToMessageId:ctx.msg.id}); return }
        catch(e) {console.warn('[AUTOAI V8] Panel inline fallback',safeErr(e))}
        finally {deleteRichPayload(key)}
      }
      return plain(ctx,'Panel interaktif belum tersedia. Gunakan .autoai voice offline, .autoai voice always, .autoai text offline, atau .autoai text always.')
    }
    const choice=cmd.match(/^(voice|text)(?:\s+(offline|always|24jam|24h))?$/)
    if(choice) {
      const cfg = await liveConfig()
      if (!cfg.key || !cfg.models.length) return plain(ctx,'Isi AUTOAI_API_KEY dan model_autoai dalam .env terlebih dahulu.')
      const presence=choice[2] ? (['24jam','24h'].includes(choice[2])?'always':choice[2]) : ((await readPrefs())[own]?.presence || 'offline')
      await setMode(own,choice[1],presence)
      return plain(ctx,`AutoAI AKTIF • ${choice[1]==='voice'?'VOICE Nahida':'TEXT Rich'} • ${presence==='always'?'24 JAM':'SAAT OFFLINE (perkiraan aktivitas)'}.\nKetik .autoai on kapan saja untuk ubah pilihan.`)
    }
    if (cmd==='offline'||cmd==='always'||cmd==='24jam'||cmd==='24h') {
      const presence= ['24jam','24h'].includes(cmd)?'always':cmd
      await setPresence(own,presence)
      return plain(ctx,presence==='always'?'AutoAI AKTIF 24 JAM selama AutoAI dihidupkan (khusus DM).':`AutoAI hanya membalas ketika owner diperkirakan tidak aktif selama ${Math.round((await liveConfig()).idleMs/60000)} menit. Bisa ketik .autoai away untuk langsung aktif.`)
    }
    if(cmd==='off') {
      await setEnabled(own,false)
      return plain(ctx,'AutoAI NONAKTIF. Riwayat dan aturan tetap tersimpan.')
    }
    if(['available','away','auto'].includes(cmd)) {
      await setPresence(own,cmd)
      return plain(ctx,cmd==='available'?'AutoAI dijeda: kamu tersedia/online.':cmd==='away'?'Mode away: AutoAI boleh menjawab DM meski userbot tetap tersambung.':`Mode otomatis: AutoAI menunggu ${Math.round((await liveConfig()).idleMs/60000)} menit tanpa aktivitas pesan owner.`)
    }
    if (cmd==='clear') { const st=await readState(); for (const k of Object.keys(st.chats)) if (k.startsWith(own+':')) delete st.chats[k]; await persist(); return plain(ctx,'Riwayat DM untuk AutoAI akun ini sudah dibersihkan.') }
    if (cmd==='status') { const on=Boolean((await readEnabled())[own]); const st=await readState(); const pref=asObj((await readPrefs())[own]); return plain(ctx,`AutoAI: ${on?'AKTIF':'NONAKTIF'}
Mode: ${pref.mode==='voice'?'VOICE NAHIDA':'TEXT RICH'}
Jadwal: ${pref.presence==='always'?'24 JAM':pref.presence==='offline'||pref.presence==='auto'?'SAAT OFFLINE (estimasi idle '+Math.round((await liveConfig()).idleMs/60000)+' menit)':pref.presence||'offline'}\nKonteks tersimpan: ${Object.keys(st.chats).filter(k=>k.startsWith(own+':')).length} percakapan (maks 90 hari)\nAturan owner: ${(st.rules[own]||[]).length}\nModel aktif: ${(await liveConfig()).models.join(' → ') || 'BELUM DISET DI .env'}
Kecepatan voice: ${(await liveConfig()).voiceSpeed.toFixed(2)}×\nBatas percobaan Nahida: ${(await liveConfig()).ttsMaxChars} karakter (lebih panjang → TEXT otomatis)\nPrivasi: pesan DM dikirim ke API AI jika aktif.`) }
    return plain(ctx,`Perintah: .autoai on (pilih VOICE/TEXT lalu OFFLINE/24 JAM) | voice offline | text always | offline | always | off | status | clear | away | available | auto\nOff tidak menghapus memori. Aturan owner: .${brandCmd()} rules | .${brandCmd()} del ID\nAutoAI hanya DM; tidak aktif di grup.`)
  },{category:'AI',primary:'autoai'})
  const _bn = brandCmd()
  const ownerAliases = [...new Set([_bn, 'celine', 'meymell', 'meyemll'].filter(Boolean))]
  if (!registry.get(_bn) && !registry.get('celine')) {
    registry.register(ownerAliases, handleOwner, {category:'AI', primary: _bn})
  }
  registry.onIncoming(incoming,{name:'Celine AutoAI V15 Normal AI + Voice fallback TEXT',privateOnly:true})
}
export const _test = { splitTextMessages, voiceSuitability, cleanVoiceText, parseDotEnv, liveConfig, isLimitStatus, alertOwner, runAI, callModel, splitSpeech, encodeVoice, deliverWithFallback, aiPool, voicePool, mutatePrefs, startSelection, selectAutoAiStep, getNahida, sendVoiceAnswer, setMode, setPresence, isOwnerAvailable, readPrefs, sendAnswer, ruleSavedAckMarkup, ruleSavedAckBasicHtml, sendRuleSavedAck, inDM, parseRuleInstruction, normalizedTerms, matchRule, inlineRich, basicHtml, sendFormatted, dedup, setEnabled, readState, incoming, handleOwner, archiveOriginal, fetchArchived, ruleSend, chooseDeleteRule, isDeleteRequest }
