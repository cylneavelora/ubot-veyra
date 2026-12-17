// NewAquaFreeV2 → Meymell Telegram; checkme. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Checkme", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah checkme khusus Telegram", usage: '{prefix}checkme' }
export async function run(ctx) { return runTool(ctx,"checkme"); }
