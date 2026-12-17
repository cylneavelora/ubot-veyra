// Meymell Telegram native — extracthashtags.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"extracthashtags", description:'Fitur extracthashtags asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}extracthashtags", hidden:false}
meta.usage = '{prefix}extracthashtags [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "extracthashtags") }
