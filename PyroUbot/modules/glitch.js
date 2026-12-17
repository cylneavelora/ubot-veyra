// NewAquaFreeV2 → Meymell Telegram; glitch. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Glitch", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal glitch (reply foto/audio)", usage: '{prefix}glitch' }
export async function run(ctx) { return runMedia(ctx,"glitch"); }
