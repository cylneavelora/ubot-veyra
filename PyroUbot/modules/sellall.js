// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/rpg/sellall.js
// WhatsApp libraries intentionally not bundled.
import { runRPG } from './_hosh_rpg.js'
export const meta = { title: "sellall", category: "Hoshino \u2022 RPG", description: "RPG ekonomi virtual dengan saldo, item, energi, cooldown dan progres tersimpan terpisah.", usage: '{prefix}sellall [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runRPG(ctx, "sellall") }
