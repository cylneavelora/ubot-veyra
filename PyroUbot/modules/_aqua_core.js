// AQUA → Meymell shared adapter. No WA library or secrets required.
export const meta={hidden:true,title:'AQUA shared adapter',emoji:'premium'};
import {randomInt} from 'node:crypto';
export const pick=xs=>xs[randomInt(xs.length)];
export const arg=ctx=>String(ctx.rawArgs??'').trim();
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const normalize=s=>String(s??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,' ').trim();
export const chatKey=c=>`${c.self?.id||'unknown'}/${String(c.msg?.chat?.id||'unknown')}`;
export const person=c=>c.self?.displayName||[c.self?.firstName,c.self?.lastName].filter(Boolean).join(' ')||c.self?.username||'Pemilik';

export function watermarkText(){
  return String(process.env.WATERMARK_TEXT || process.env.CREDITS_TEXT || 'Userbot by @celineveyra').trim()
}

/** Kartu Cara Pakai + blok <pre> (tombol salin native Telegram) */
export function usageGuideHtml(c, { command, description, usage, example, tip } = {}) {
  const prefix = String(c?.prefix || process.env.DEFAULT_PREFIX || '.')
  const cmd = String(command || c?.command || 'cmd').replace(/^\.+/, '')
  const desc = String(description || c?.module?.description || c?.meta?.description || 'Ikuti format di bawah.')
  const usageLine = String(usage || `${prefix}${cmd}`)
  const ex = example ? String(example) : ''
  const wm = watermarkText()
  const emoji = (k) => (c?.rich?.emoji ? c.rich.emoji(k) : '')
  return `
<h2>${emoji('gear') || '⚙️'} Cara Pakai .${esc(cmd)}</h2>
<p>${esc(desc)}</p>
<pre>${esc(usageLine)}</pre>
${ex ? `<blockquote>${emoji('sparkle') || '✨'} Contoh: <code>${esc(ex)}</code></blockquote>` : ''}
<blockquote>${emoji('info') || 'ℹ️'} ${esc(String(tip || 'Balas sesuai format di atas.'))}</blockquote>
<blockquote>${esc(wm)}</blockquote>`
}

export async function sayUsage(c, opts = {}) {
  const html = usageGuideHtml(c, opts)
  const head = `Cara Pakai .${String(opts.command || c?.command || 'cmd').replace(/^\.+/,'')}`
  if (c.rich?.reply) {
    try {
      return await c.rich.reply(html, { title: head, description: opts.description || head })
    } catch {}
  }
  return say(c, head, opts.usage || opts.description || '', { premium: false })
}

export async function say(c,title,body,{premium=true}={}){
 const head=String(title||'INFO').slice(0,120), message=String(body||'').slice(0,3500);
 const wm = watermarkText()
 if(premium && c.rich?.reply && c.rich?.emoji){
  let timer;
  try{
   await Promise.race([
     c.rich.reply(
       `<h2>${c.rich.emoji('premium')} ${esc(head)}</h2><blockquote>${esc(message).replaceAll('\n','<br>')}</blockquote><blockquote>${esc(wm)}</blockquote>`,
       {title:head,description:head}
     ),
     new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('RICH_TIMEOUT')),4500)})
   ]);
   return;
  }catch(e){ /* plain fallback */ }
  finally{if(timer)clearTimeout(timer)}
 }
 if(c.client?.sendText) return c.client.sendText(c.msg.chat.id,`${head}\n\n${message}\n\n${wm}`.slice(0,3990),{replyTo:c.msg.id});
 if(c.msg?.replyText)return c.msg.replyText(`${head}\n\n${message}\n\n${wm}`.slice(0,3990));
 throw Error('Telegram text API tidak tersedia');
}

export async function safe(c,fn){
  try{
    return await fn()
  }catch(e){
    const msg = String(e?.message||e)
    // Error "reply media dulu" → tampilkan Cara Pakai rapi, bukan hanya GAGAL
    if (/reply (foto|gambar|audio|video|media|sticker)/i.test(msg) || /dulu\.?$/i.test(msg) && /reply/i.test(msg)) {
      const cmd = String(c?.command || c?.module?.command || c?.meta?.title || 'fitur').toLowerCase().replace(/\s+/g,'')
      const prefix = String(c?.prefix || '.')
      return sayUsage(c, {
        command: cmd,
        description: c?.module?.description || c?.meta?.description || msg,
        usage: `${prefix}${cmd}`,
        tip: msg
      })
    }
    return say(c,'❌ GAGAL', msg.slice(0,280), {premium:true})
  }
}
