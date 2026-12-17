// Meymell Telegram native — redactemail.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"redactemail", description:'Fitur redactemail asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}redactemail", hidden:false}
meta.usage = '{prefix}redactemail [teks/angka atau reply pesan]'
export async function run(ctx) { return runTool(ctx, "redactemail") }
