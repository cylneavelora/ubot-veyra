// Meymell Telegram native — collapsewhitespace.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"collapsewhitespace", description:'Fitur collapsewhitespace asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}collapsewhitespace", hidden:false}
meta.usage = '{prefix}collapsewhitespace [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "collapsewhitespace") }
