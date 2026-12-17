// Meymell Telegram native — datediffdays.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"datediffdays", description:'Fitur datediffdays asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}datediffdays", hidden:false}
meta.usage = '{prefix}datediffdays 2026-10-13 2026-12-31'
export async function run(ctx) { return runTool(ctx, "datediffdays") }
