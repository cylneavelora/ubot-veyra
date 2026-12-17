// Meymell Telegram native — ipv4check.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"ipv4check", description:'Fitur ipv4check asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}ipv4check", hidden:false}
meta.usage = '{prefix}ipv4check [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "ipv4check") }
