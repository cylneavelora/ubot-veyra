// Meymell Telegram native — extractmentions.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"extractmentions", description:'Fitur extractmentions asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}extractmentions", hidden:false}
meta.usage = '{prefix}extractmentions [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "extractmentions") }
