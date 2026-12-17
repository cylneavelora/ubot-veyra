// Meymell Telegram native — indentlines.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"indentlines", description:'Fitur indentlines asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}indentlines", hidden:false}
meta.usage = '{prefix}indentlines [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "indentlines") }
