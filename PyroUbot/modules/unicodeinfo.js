// Meymell Telegram native — unicodeinfo.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"unicodeinfo", description:'Fitur unicodeinfo asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}unicodeinfo", hidden:false}
meta.usage = '{prefix}unicodeinfo [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "unicodeinfo") }
