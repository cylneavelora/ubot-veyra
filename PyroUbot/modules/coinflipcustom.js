// Meymell Telegram native — coinflipcustom.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"coinflipcustom", description:'Fitur coinflipcustom asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}coinflipcustom", hidden:false}
meta.usage = '{prefix}coinflipcustom [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "coinflipcustom") }
