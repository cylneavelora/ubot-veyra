// Meymell Telegram native — percentagecalc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"percentagecalc", description:'Fitur percentagecalc asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}percentagecalc", hidden:false}
meta.usage = '{prefix}percentagecalc [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "percentagecalc") }
