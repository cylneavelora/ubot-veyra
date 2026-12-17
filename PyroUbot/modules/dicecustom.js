// Meymell Telegram native — dicecustom.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"dicecustom", description:'Fitur dicecustom asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}dicecustom", hidden:false}
meta.usage = '{prefix}dicecustom 2d6'
export async function run(ctx) { return runTool(ctx, "dicecustom") }
