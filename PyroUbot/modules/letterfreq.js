// Meymell Telegram native — letterfreq.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"letterfreq", description:'Fitur letterfreq asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}letterfreq", hidden:false}
meta.usage = '{prefix}letterfreq [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "letterfreq") }
