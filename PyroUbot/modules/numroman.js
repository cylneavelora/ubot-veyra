// Meymell Telegram native — numroman.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"numroman", description:'Fitur numroman asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}numroman", hidden:false}
meta.usage = '{prefix}numroman [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "numroman") }
