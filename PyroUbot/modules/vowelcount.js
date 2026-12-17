// Meymell Telegram native — vowelcount.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"vowelcount", description:'Fitur vowelcount asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}vowelcount", hidden:false}
meta.usage = '{prefix}vowelcount [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "vowelcount") }
