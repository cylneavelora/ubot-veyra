// Meymell Telegram native — urldetails.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"urldetails", description:'Fitur urldetails asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}urldetails", hidden:false}
meta.usage = '{prefix}urldetails [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "urldetails") }
