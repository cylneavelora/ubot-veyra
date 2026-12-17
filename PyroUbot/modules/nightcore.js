// NewAquaFreeV2 → Meymell Telegram; nightcore. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Nightcore", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal nightcore (reply foto/audio)", usage: '{prefix}nightcore' }
export async function run(ctx) { return runMedia(ctx,"nightcore"); }
