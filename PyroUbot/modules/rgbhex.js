// Meymell Telegram native — rgbhex.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"rgbhex", description:'Fitur rgbhex asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}rgbhex", hidden:false}
meta.usage = '{prefix}rgbhex 255,0,128'
export async function run(ctx) { return runTool(ctx, "rgbhex") }
