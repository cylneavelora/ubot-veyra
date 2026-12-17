// Meymell Telegram native — percentchange.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"percentchange", description:'Fitur percentchange asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}percentchange", hidden:false}
meta.usage = '{prefix}percentchange [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "percentchange") }
