// Meymell Telegram native — primecheck.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"primecheck", description:'Fitur primecheck asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}primecheck", hidden:false}
meta.usage = '{prefix}primecheck 97'
export async function run(ctx) { return runTool(ctx, "primecheck") }
