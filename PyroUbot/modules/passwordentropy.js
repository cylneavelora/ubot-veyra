// Meymell Telegram native — passwordentropy.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"passwordentropy", description:'Fitur passwordentropy asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}passwordentropy", hidden:false}
meta.usage = '{prefix}passwordentropy [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "passwordentropy") }
