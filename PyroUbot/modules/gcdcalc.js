// Meymell Telegram native — gcdcalc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"gcdcalc", description:'Fitur gcdcalc asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}gcdcalc", hidden:false}
meta.usage = '{prefix}gcdcalc 12 18'
export async function run(ctx) { return runTool(ctx, "gcdcalc") }
