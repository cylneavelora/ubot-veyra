// NewAquaFreeV2 → Meymell Telegram; slow. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Slow", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal slow (reply foto/audio)", usage: '{prefix}slow' }
export async function run(ctx) { return runMedia(ctx,"slow"); }
