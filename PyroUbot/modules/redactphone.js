// Meymell Telegram native — redactphone.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"redactphone", description:'Fitur redactphone asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}redactphone", hidden:false}
meta.usage = '{prefix}redactphone [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "redactphone") }
