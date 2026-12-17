// Meymell Telegram native — unicode2text.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"unicode2text", description:'Fitur unicode2text asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}unicode2text", hidden:false}
meta.usage = '{prefix}unicode2text [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "unicode2text") }
