// Meymell Telegram native — extractnumbers.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"extractnumbers", description:'Fitur extractnumbers asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}extractnumbers", hidden:false}
meta.usage = '{prefix}extractnumbers [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "extractnumbers") }
