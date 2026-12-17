// Meymell Telegram native — randomteams.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"randomteams", description:'Fitur randomteams asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}randomteams", hidden:false}
meta.usage = '{prefix}randomteams 2 ⏎ Ali ⏎ Budi ⏎ Citra ⏎ Dina'
export async function run(ctx) { return runTool(ctx, "randomteams") }
