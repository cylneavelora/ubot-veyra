// NewAquaFreeV2 → Meymell Telegram; 8ballpool. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "8Ballpool", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi 8ballpool, masukkan 2–8 peserta dipisah koma", usage: '{prefix}8ballpool' }
export async function run(ctx) { return playRace(ctx,"8ballpool"); }
