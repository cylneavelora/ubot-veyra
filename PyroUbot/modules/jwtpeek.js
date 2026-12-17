// Meymell Telegram native — jwtpeek.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"jwtpeek", description:'Fitur jwtpeek asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}jwtpeek", hidden:false}
meta.usage = '{prefix}jwtpeek <token JWT>'
export async function run(ctx) { return runTool(ctx, "jwtpeek") }
