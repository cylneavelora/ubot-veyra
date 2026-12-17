// Meymell Telegram native — stddevtool.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"stddevtool", description:'Fitur stddevtool asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}stddevtool", hidden:false}
meta.usage = '{prefix}stddevtool [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "stddevtool") }
