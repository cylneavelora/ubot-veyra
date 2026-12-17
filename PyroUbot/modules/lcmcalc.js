// Meymell Telegram native — lcmcalc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"lcmcalc", description:'Fitur lcmcalc asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}lcmcalc", hidden:false}
meta.usage = '{prefix}lcmcalc [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "lcmcalc") }
