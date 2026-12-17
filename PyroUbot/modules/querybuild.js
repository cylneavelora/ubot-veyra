// Meymell Telegram native — querybuild.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"querybuild", description:'Fitur querybuild asli Telegram; tidak memakai Baileys atau AI.', category:"Data & Dev", emoji:"puzzle", usage:"{prefix}querybuild", hidden:false}
meta.usage = '{prefix}querybuild kunci=nilai'
export async function run(ctx) { return runTool(ctx, "querybuild") }
