// Meymell Telegram native — queryparse.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"queryparse", description:'Fitur queryparse asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}queryparse", hidden:false}
meta.usage = '{prefix}queryparse ?a=1&b=2'
export async function run(ctx) { return runTool(ctx, "queryparse") }
