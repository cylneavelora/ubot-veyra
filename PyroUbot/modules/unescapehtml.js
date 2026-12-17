// Meymell Telegram native — unescapehtml.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"unescapehtml", description:'Fitur unescapehtml asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}unescapehtml", hidden:false}
meta.usage = '{prefix}unescapehtml [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "unescapehtml") }
