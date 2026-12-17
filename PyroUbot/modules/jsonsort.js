// Meymell Telegram native — jsonsort.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jsonsort", description:'Fitur jsonsort asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jsonsort", hidden:false}
meta.usage = '{prefix}jsonsort [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "jsonsort") }
