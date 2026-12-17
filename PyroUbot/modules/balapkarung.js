// NewAquaFreeV2 → Meymell Telegram; balapkarung. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "Balapkarung", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi balapkarung, masukkan 2–8 peserta dipisah koma", usage: '{prefix}balapkarung' }
export async function run(ctx) { return playRace(ctx,"balapkarung"); }
