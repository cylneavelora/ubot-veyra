// Meymell Telegram native — randomline.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"randomline", description:'Fitur randomline asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}randomline", hidden:false}
meta.usage = '{prefix}randomline [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "randomline") }
