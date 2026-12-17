// NewAquaFreeV2 → Meymell Telegram; metadatadesc. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Metadatadesc", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah metadatadesc khusus Telegram", usage: '{prefix}metadatadesc' }
export async function run(ctx) { return runTool(ctx,"metadatadesc"); }
