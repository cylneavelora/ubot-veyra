// Meymell Telegram native — numdivisors.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"numdivisors", description:'Fitur numdivisors asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}numdivisors", hidden:false}
meta.usage = '{prefix}numdivisors [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "numdivisors") }
