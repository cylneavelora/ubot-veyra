// NewAquaFreeV2 → Meymell Telegram; aduayam. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "Aduayam", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi aduayam, masukkan 2–8 peserta dipisah koma", usage: '{prefix}aduayam' }
export async function run(ctx) { return playRace(ctx,"aduayam"); }
