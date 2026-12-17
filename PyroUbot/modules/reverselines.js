// Meymell Telegram native — reverselines.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"reverselines", description:'Fitur reverselines asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}reverselines", hidden:false}
meta.usage = '{prefix}reverselines [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "reverselines") }
