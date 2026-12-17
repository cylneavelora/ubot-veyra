// Meymell Telegram native — base32dec.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"base32dec", description:'Fitur base32dec asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}base32dec", hidden:false}
meta.usage = '{prefix}base32dec NBSWY3DP'
export async function run(ctx) { return runTool(ctx, "base32dec") }
