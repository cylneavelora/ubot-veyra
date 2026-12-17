// NewAquaFreeV2 → Meymell Telegram; reminder. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Reminder", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah reminder khusus Telegram", usage: '{prefix}reminder' }
export async function run(ctx) { return runTool(ctx,"reminder"); }
