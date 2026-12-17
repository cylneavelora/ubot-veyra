// NewAquaFreeV2 → Meymell Telegram; applemusic. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Applemusic", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah applemusic khusus Telegram", usage: '{prefix}applemusic' }
export async function run(ctx) { return runTool(ctx,"applemusic"); }
