// NewAquaFreeV2 → Meymell Telegram; npmsearch. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Npmsearch", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah npmsearch khusus Telegram", usage: '{prefix}npmsearch' }
export async function run(ctx) { return runTool(ctx,"npmsearch"); }
