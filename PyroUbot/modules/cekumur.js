// NewAquaFreeV2 → Meymell Telegram; cekumur. WA libraries are NOT imported.
import {runTool} from './_aqua_services.js'
export const meta = { title: "Cekumur", category: 'AQUA • Tools', aliases: [], emoji: 'premium', description: "Perintah cekumur khusus Telegram", usage: '{prefix}cekumur' }
export async function run(ctx) { return runTool(ctx,"cekumur"); }
