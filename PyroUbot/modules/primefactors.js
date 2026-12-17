// Meymell Telegram native — primefactors.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"primefactors", description:'Fitur primefactors asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}primefactors", hidden:false}
meta.usage = '{prefix}primefactors [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "primefactors") }
