// NewAquaFreeV2 → Meymell Telegram; translate. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Translate", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah translate khusus Telegram", usage: '{prefix}translate' }
export async function run(ctx) { return runTool(ctx,"translate"); }
