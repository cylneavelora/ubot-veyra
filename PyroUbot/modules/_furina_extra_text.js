export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
// These are Telegram TEXT adaptations of FURINA image-style commands. No image rendering claimed.
import { premiumSend } from './_furina_premium.js'
const limit=x=>String(x||'').trim().slice(0,500)
const up=s=>s.toLocaleUpperCase('id')
const spaced=s=>[...s].join('  ')
const border=(s,a='✦')=>`${a.repeat(14)}\n  ${s}\n${a.repeat(14)}`
const patterns={
 glowingtext:s=>`✨ ${spaced(up(s))} ✨\n💫 ${s} 💫`,
 gradienttext:s=>`🔴 ${up(s)}\n🟠 ${up(s)}\n🟡 ${up(s)}\n🟢 ${up(s)}\n🔵 ${up(s)}`,
 royaltext:s=>border('👑 '+up(s)+' 👑','♛'),
 watercolortext:s=>`🎨🩵 ${spaced(s)} 💜🎨`,
 lighteffects:s=>border('💡 '+up(s)+' 💡','☆'),
 luxurygold:s=>border('🏆 '+up(s)+' 🏆','◆'),
 papercutstyle:s=>`✂️┌────────────────┐\n   ${s.replace(/\n/g,' ')}\n└────────────────┘`,
 galaxywallpaper:s=>`🌌 ✦ ⋆ ˚　${up(s)}　˚ ⋆ ✦ 🌠`,
 underwatertext:s=>`🫧 °。° ${spaced(s)} °。° 🐠`,
 typographytext:s=>`╔═══════════════╗\n  ${up(s)}\n╚═══════════════╝`,
 writetext:s=>`🖋️「${s}」`,
 pixelglitch:s=>`▓▒░ ${up(s)} ░▒▓`,
 flagtext:s=>`🚩 ${up(s)} 🚩`,
 flag3dtext:s=>`🎏『${spaced(up(s))}』🎏`
}
export async function textStyle(ctx,action){
 const s=limit(ctx.rawArgs||ctx.args?.join(' '));if(!s)return premiumSend(ctx,`Contoh: .${ctx.command} Celine`,'sparkle')
 const fn=patterns[action];if(!fn)throw new Error('Efek teks tidak ada')
 return premiumSend(ctx,`✨ Efek teks Telegram (${action})\n${fn(s)}`,'sparkle')
}
