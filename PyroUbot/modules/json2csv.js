// Meymell Telegram native — json2csv.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"json2csv", description:'Fitur json2csv asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}json2csv", hidden:false}
meta.usage = '{prefix}json2csv [{"nama":"Ani"}]'
export async function run(ctx) { return runTool(ctx, "json2csv") }
