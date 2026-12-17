// Meymell Telegram native — dateplus.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"dateplus", description:'Fitur dateplus asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}dateplus", hidden:false}
meta.usage = '{prefix}dateplus 2026-10-13 7'
export async function run(ctx) { return runTool(ctx, "dateplus") }
