// Meymell Telegram native — jsonkeys.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jsonkeys", description:'Fitur jsonkeys asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jsonkeys", hidden:false}
meta.usage = '{prefix}jsonkeys [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "jsonkeys") }
