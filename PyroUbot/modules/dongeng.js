// NewAquaFreeV2 → Meymell Telegram; dongeng. WA libraries are NOT imported.
import {runDongeng} from './_aqua_dongeng.js'
export const meta = { title: "Dongeng", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Dongeng pendek offline; .dongeng list atau nomor", usage: '{prefix}dongeng' }
export async function run(ctx) { return runDongeng(ctx); }
