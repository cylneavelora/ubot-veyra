// Meymell Telegram native — digitsum.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"digitsum", description:'Fitur digitsum asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}digitsum", hidden:false}
meta.usage = '{prefix}digitsum [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "digitsum") }
