// Meymell Telegram native — prefixlines.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"prefixlines", description:'Fitur prefixlines asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}prefixlines", hidden:false}
meta.usage = '{prefix}prefixlines [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "prefixlines") }
