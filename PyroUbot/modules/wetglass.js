// NewAquaFreeV2 → Meymell Telegram; wetglass. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Wetglass", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal wetglass (reply foto/audio)", usage: '{prefix}wetglass' }
export async function run(ctx) { return runMedia(ctx,"wetglass"); }
