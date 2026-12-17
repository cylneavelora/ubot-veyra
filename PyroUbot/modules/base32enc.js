// Meymell Telegram native — base32enc.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"base32enc", description:'Fitur base32enc asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}base32enc", hidden:false}
meta.usage = '{prefix}base32enc [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "base32enc") }
