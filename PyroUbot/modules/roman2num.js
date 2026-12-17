// Meymell Telegram native — roman2num.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"roman2num", description:'Fitur roman2num asli Telegram; tidak memakai Baileys atau AI.', category:"Angka & Waktu", emoji:"chart", usage:"{prefix}roman2num", hidden:false}
meta.usage = '{prefix}roman2num [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "roman2num") }
