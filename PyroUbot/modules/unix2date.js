// Meymell Telegram native — unix2date.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"unix2date", description:'Fitur unix2date asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}unix2date", hidden:false}
meta.usage = '{prefix}unix2date [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "unix2date") }
