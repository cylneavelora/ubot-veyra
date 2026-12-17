// Meymell Telegram native — mediantool.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"mediantool", description:'Fitur mediantool asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}mediantool", hidden:false}
meta.usage = '{prefix}mediantool [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "mediantool") }
