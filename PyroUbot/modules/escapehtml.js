// Meymell Telegram native — escapehtml.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"escapehtml", description:'Fitur escapehtml asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}escapehtml", hidden:false}
meta.usage = '{prefix}escapehtml [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "escapehtml") }
