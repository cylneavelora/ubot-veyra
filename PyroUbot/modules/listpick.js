// Meymell Telegram native — listpick.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"listpick", description:'Fitur listpick asli Telegram; tidak memakai Baileys atau AI.', category:"Game & Pilihan", emoji:"star", usage:"{prefix}listpick", hidden:false}
meta.usage = '{prefix}listpick [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "listpick") }
