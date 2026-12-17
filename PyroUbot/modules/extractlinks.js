// Meymell Telegram native — extractlinks.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"extractlinks", description:'Fitur extractlinks asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}extractlinks", hidden:false}
meta.usage = '{prefix}extractlinks [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "extractlinks") }
