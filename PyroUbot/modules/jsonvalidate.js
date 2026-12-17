// Meymell Telegram native — jsonvalidate.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jsonvalidate", description:'Fitur jsonvalidate asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jsonvalidate", hidden:false}
meta.usage = '{prefix}jsonvalidate [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "jsonvalidate") }
