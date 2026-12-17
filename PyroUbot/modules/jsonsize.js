// Meymell Telegram native — jsonsize.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jsonsize", description:'Fitur jsonsize asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jsonsize", hidden:false}
meta.usage = '{prefix}jsonsize [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "jsonsize") }
