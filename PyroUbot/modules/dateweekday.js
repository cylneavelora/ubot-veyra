// Meymell Telegram native — dateweekday.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"dateweekday", description:'Fitur dateweekday asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}dateweekday", hidden:false}
meta.usage = '{prefix}dateweekday 2026-10-13'
export async function run(ctx) { return runTool(ctx, "dateweekday") }
