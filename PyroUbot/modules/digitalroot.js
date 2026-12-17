// Meymell Telegram native — digitalroot.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"digitalroot", description:'Fitur digitalroot asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}digitalroot", hidden:false}
meta.usage = '{prefix}digitalroot [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "digitalroot") }
