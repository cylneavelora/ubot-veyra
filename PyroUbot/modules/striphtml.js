// Meymell Telegram native — striphtml.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"striphtml", description:'Fitur striphtml asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}striphtml", hidden:false}
meta.usage = '{prefix}striphtml [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "striphtml") }
