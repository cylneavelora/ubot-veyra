// NewAquaFreeV2 → Meymell Telegram; jam. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Jam", category: 'AQUA • Tools', aliases: ["timeis"], emoji: 'premium', description: "Perintah jam khusus Telegram", usage: '{prefix}jam' }
export async function run(ctx) { return runTool(ctx,"jam"); }
