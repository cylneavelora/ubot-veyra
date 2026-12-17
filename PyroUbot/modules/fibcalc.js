// Meymell Telegram native — fibcalc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"fibcalc", description:'Fitur fibcalc asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}fibcalc", hidden:false}
meta.usage = '{prefix}fibcalc [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "fibcalc") }
