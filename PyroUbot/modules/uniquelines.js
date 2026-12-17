// Meymell Telegram native — uniquelines.
import {runTool} from './_meymell_extra_core.js'
export const meta = {title:"uniquelines", description:'Fitur uniquelines asli Telegram; tidak memakai Baileys atau AI.', category:"Teks", emoji:"keyboard", usage:"{prefix}uniquelines", hidden:false}
meta.usage = '{prefix}uniquelines a ⏎ b ⏎ a'
export async function run(ctx) { return runTool(ctx, "uniquelines") }
