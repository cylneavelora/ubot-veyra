// NewAquaFreeV2 → Meymell Telegram; cekid. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Cekid", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah cekid khusus Telegram", usage: '{prefix}cekid' }
export async function run(ctx) { return runTool(ctx,"cekid"); }
