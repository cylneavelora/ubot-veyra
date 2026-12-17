// Meymell Telegram native — readingtime.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"readingtime", description:'Fitur readingtime asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}readingtime", hidden:false}
meta.usage = '{prefix}readingtime [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "readingtime") }
