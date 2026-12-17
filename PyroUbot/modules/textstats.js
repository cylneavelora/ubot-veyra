// Meymell Telegram native — textstats.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"textstats", description:'Fitur textstats asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}textstats", hidden:false}
meta.usage = '{prefix}textstats [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "textstats") }
