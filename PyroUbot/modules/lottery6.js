// Meymell Telegram native — lottery6.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"lottery6", description:'Fitur lottery6 asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}lottery6", hidden:false}
meta.usage = '{prefix}lottery6 [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "lottery6") }
