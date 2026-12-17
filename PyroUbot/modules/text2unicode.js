// Meymell Telegram native — text2unicode.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"text2unicode", description:'Fitur text2unicode asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}text2unicode", hidden:false}
meta.usage = '{prefix}text2unicode [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "text2unicode") }
