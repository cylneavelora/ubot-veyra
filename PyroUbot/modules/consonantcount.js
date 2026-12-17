// Meymell Telegram native — consonantcount.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"consonantcount", description:'Fitur consonantcount asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}consonantcount", hidden:false}
meta.usage = '{prefix}consonantcount [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "consonantcount") }
