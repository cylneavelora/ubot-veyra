// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/game/sos.js
// WhatsApp libraries intentionally not bundled.
import { runGame } from './_hosh_games.js'
export const meta = { title: "sos", category: "Hoshino \u2022 Permainan", description: "Permainan interaktif berbasis sesi per akun dan chat.", usage: '{prefix}sos [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runGame(ctx, "sos") }
