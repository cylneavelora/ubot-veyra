// Meymell Telegram native — initials.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"initials", description:'Fitur initials asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}initials", hidden:false}
meta.usage = '{prefix}initials [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "initials") }
