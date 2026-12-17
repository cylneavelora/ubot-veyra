// Meymell Telegram native — wordwrap.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"wordwrap", description:'Fitur wordwrap asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}wordwrap", hidden:false}
meta.usage = '{prefix}wordwrap [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "wordwrap") }
