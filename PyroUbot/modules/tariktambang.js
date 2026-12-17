// NewAquaFreeV2 → Meymell Telegram; tariktambang. WA libraries are NOT imported.
import {playRace} from './_aqua_games.js'
export const meta = { title: "Tariktambang", category: 'AQUA • Games', aliases: [], emoji: 'premium', description: "Simulasi tariktambang, masukkan 2–8 peserta dipisah koma", usage: '{prefix}tariktambang' }
export async function run(ctx) { return playRace(ctx,"tariktambang"); }
