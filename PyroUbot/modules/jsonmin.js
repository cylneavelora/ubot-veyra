// Meymell Telegram native — jsonmin.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jsonmin", description:'Fitur jsonmin asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jsonmin", hidden:false}
meta.usage = '{prefix}jsonmin [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "jsonmin") }
