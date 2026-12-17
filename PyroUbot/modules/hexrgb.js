// Meymell Telegram native — hexrgb.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"hexrgb", description:'Fitur hexrgb asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}hexrgb", hidden:false}
meta.usage = '{prefix}hexrgb #ff8800'
export async function run(ctx) { return runTool(ctx, "hexrgb") }
