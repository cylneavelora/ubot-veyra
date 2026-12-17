// Meymell Telegram native — codepoints.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"codepoints", description:'Fitur codepoints asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}codepoints", hidden:false}
meta.usage = '{prefix}codepoints [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "codepoints") }
