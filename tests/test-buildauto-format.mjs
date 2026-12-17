import assert from 'node:assert/strict'
process.env.OPENAI_API_KEY='sk-x'; process.env.BOT_TOKEN='1:a'; process.env.BUILDAUTO_COOLDOWN_MS='0'
const K = await import('../PyroUbot/core/helpers/rich-build-kit.js')
const BA = await import('../PyroUbot/modules/buildauto.js')
const ORIG = `Lagi cari cara menghasilkan uang tambahan tanpa modal dan bisa dikerjakan dari rumah?

Langsung daftar di sini (gratis):
https://buzzmisi.id/register?ref=UYUEB6MU

Aplikasi garapan freelance micro-task! ( Kerjakan misi dan dapatkan hadiah )

Kamu tinggal hubungkan akun media sosialmu ( hanya perlu username dan screenshot profile tanpa password akun), lalu kerjakan tugas-tugas ringan seperti:
- Like konten
- Follow akun
- Komentar
- Share campaign

Didukung di hampir semua platform besar:
Instagram, Facebook, YouTube, X (Twitter), Shopee, Threads, LinkedIn, Twitch, Play Store, App Store, Google, SoundCloud, dan Spotify.

Yang paling menarik:
✅ Tugas cepat selesai
✅ Minimal WD hanya Rp 5.000
✅ Bisa ditarik ke Bank atau E-Wallet

Sudah banyak yang berhasil narik setiap hari. Mau coba juga?

Tutorial / penjelasan tentang BuzzMisi : https://youtu.be/QG8JaUpbszw?si=kHhu5c8Q
Join Grup / Komunitas BuzzMisi:
https://chat.whatsapp.com/LNK0E1wyZ2ZKvIHNou4N06?s=cl&p=a&mlu=4`
assert.ok(K.isFormatMode({ repliedText: ORIG })); assert.ok(!K.isFormatMode({ instruction: 'promo akun game 10rb' }))
// lokal: isi 100% asli
const lb = K.localFormatBlocks(ORIG); const h = K.blocksToRichHtml(lb).html
console.log(h.replace(/<tg-emoji[^>]*>(.*?)<\/tg-emoji>/g,'$1'))
assert.ok(K.coverageRatio(ORIG, lb) > 0.95); assert.ok(K.blocksToRichHtml(lb).html.includes("<h3>Yang paling menarik</h3>"))
assert.equal((h.match(/<ul>/g)||[]).length, 2); assert.ok(!h.includes('✅ Tugas'), 'marker dibuang')
assert.ok(h.includes('<a href="https://buzzmisi.id/register?ref=UYUEB6MU">'))
assert.ok(h.includes('&amp;p=a&amp;mlu=4</a>'))
// guard: AI yang menulis ulang ditolak
const rewritten = K.normalizeAiBlocks({blocks:[{type:'heading',text:'💰 Cuan Online'},{type:'paragraph',text:'Daftar sekarang!'},{type:'list',style:'bullet',items:[{text:'✅ Like'},{text:'🔥 Follow'}]}]})
assert.ok(K.coverageRatio(ORIG, rewritten) < 0.5)
assert.deepEqual(rewritten[2].items.map(i=>i.text), ['Like','Follow']); assert.equal(rewritten[2].style,'check')
// modul: AI menulis ulang -> fallback lokal; AI setia -> dipakai
const J=(o)=>({ok:true,status:200,json:async()=>o})
const run = async (content) => { globalThis.fetch=async(u,o)=>{ if(String(u).includes('openai.com')) return J({model:'gpt-4o-mini',choices:[{message:{content}}]}); throw new Error('off')}
  const out={rich:[]}; await BA.run({prefix:'x',rawArgs:'',self:{id:1},manager:{},client:{getReplyTo:async()=>({text:ORIG,media:null})},msg:{text:'xbuildauto',replyText:async t=>{out.t=t},edit:async()=>{}},rich:{reply:async(html,o)=>{out.rich.push({html,o});return true}}}); return out }
let o = await run(JSON.stringify({blocks:[{type:'heading',text:'Cuan'},{type:'list',items:[{text:'a'}]},{type:'buttons',buttons:[{text:'Daftar',url:'https://buzzmisi.id'}]}]}))
assert.ok(o.rich[0].html.includes('Mode Lokal</small>'), 'AI melenceng → lokal')
const urls0 = o.rich[0].o.replyMarkup.inline_keyboard.flat().map((b) => b.url)
assert.ok(urls0.includes('https://buzzmisi.id/register?ref=UYUEB6MU') && urls0.includes('https://youtu.be/QG8JaUpbszw?si=kHhu5c8Q'), 'tombol dari link di teks asli')
assert.ok(!urls0.includes('https://buzzmisi.id'), 'tombol buatan AI diabaikan di mode Rapikan')
const faithful = JSON.stringify({blocks: lb.map(b=>b.type==='list'?{type:'list',style:'bullet',items:b.items.map(i=>({text:'✅ '+i.text}))}:b)})
o = await run(faithful); assert.ok(o.rich[0].html.includes('gpt-4o-mini • OpenAI</small>') && o.rich[0].html.includes('<input type="checkbox" checked>Like konten'))
console.log('FORMAT TESTS OK')
