// NewAquaFreeV2 → Meymell Telegram; balaplari. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "Balaplari", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi balaplari, masukkan 2–8 peserta dipisah koma", usage: '{prefix}balaplari' }
export async function run(ctx) { return playRace(ctx,"balaplari"); }
