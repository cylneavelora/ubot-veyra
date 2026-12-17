// Meymell Telegram native — kebabtext.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"kebabtext", description:'Fitur kebabtext asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}kebabtext", hidden:false}
meta.usage = '{prefix}kebabtext [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "kebabtext") }
