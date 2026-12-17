// Meymell Telegram native — csvpreview.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"csvpreview", description:'Fitur csvpreview asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}csvpreview", hidden:false}
meta.usage = '{prefix}csvpreview [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "csvpreview") }
