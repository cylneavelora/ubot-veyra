// Meymell Telegram native — weekdaysbetween.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"weekdaysbetween", description:'Fitur weekdaysbetween asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}weekdaysbetween", hidden:false}
meta.usage = '{prefix}weekdaysbetween [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "weekdaysbetween") }
