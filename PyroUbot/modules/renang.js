// NewAquaFreeV2 → Meymell Telegram; renang. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "Renang", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi renang, masukkan 2–8 peserta dipisah koma", usage: '{prefix}renang' }
export async function run(ctx) { return playRace(ctx,"renang"); }
