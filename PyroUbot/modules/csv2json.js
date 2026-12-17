// Meymell Telegram native — csv2json.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"csv2json", description:'Fitur csv2json asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}csv2json", hidden:false}
meta.usage = '{prefix}csv2json nama,usia ⏎ Ani,20'
export async function run(ctx) { return runTool(ctx, "csv2json") }
