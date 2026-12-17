// Meymell Telegram native — slugtext.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"slugtext", description:'Fitur slugtext asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}slugtext", hidden:false}
meta.usage = '{prefix}slugtext [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "slugtext") }
