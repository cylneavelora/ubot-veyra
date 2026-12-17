// NewAquaFreeV2 → Meymell Telegram; kalkulator. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Kalkulator", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah kalkulator khusus Telegram", usage: '{prefix}kalkulator' }
export async function run(ctx) { return runTool(ctx,"kalkulator"); }
