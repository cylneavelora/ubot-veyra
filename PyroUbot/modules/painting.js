// NewAquaFreeV2 → Meymell Telegram; painting. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Painting", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal painting (reply foto/audio)", usage: '{prefix}painting' }
export async function run(ctx) { return runMedia(ctx,"painting"); }
