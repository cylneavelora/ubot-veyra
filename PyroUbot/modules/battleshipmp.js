// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/game/battleshipmp.js
// WhatsApp libraries intentionally not bundled.
import { runGame } from './_hosh_games.js'
export const meta = { title: "battleshipmp", category: "Hoshino \u2022 Permainan", description: "Permainan interaktif berbasis sesi per akun dan chat.", usage: '{prefix}battleshipmp [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runGame(ctx, "battleshipmp") }
