// NewAquaFreeV2 → Meymell Telegram; bass. WA libraries are NOT imported.
import {runMedia} from './_aqua_media.js'
export const meta = { title: "Bass", category: 'AQUA • Media', aliases: [], emoji: 'premium', description: "Filter media lokal bass (reply foto/audio)", usage: '{prefix}bass' }
export async function run(ctx) { return runMedia(ctx,"bass"); }
