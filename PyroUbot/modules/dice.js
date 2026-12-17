// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/rpg/dice.js
// WhatsApp libraries intentionally not bundled.
import { runGame } from './_hosh_games.js'
export const meta = { title: "dice", category: "Hoshino \u2022 Permainan", description: "Permainan interaktif berbasis sesi per akun dan chat.", usage: '{prefix}dice [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runGame(ctx, "dice") }
