// Meymell Telegram native — factcalc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"factcalc", description:'Fitur factcalc asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}factcalc", hidden:false}
meta.usage = '{prefix}factcalc [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "factcalc") }
