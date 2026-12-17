// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/rpg/work.js
// WhatsApp libraries intentionally not bundled.
import { runRPG } from './_hosh_rpg.js'
export const meta = { title: "work", category: "Hoshino \u2022 RPG", description: "RPG ekonomi virtual dengan saldo, item, energi, cooldown dan progres tersimpan terpisah.", usage: '{prefix}work [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runRPG(ctx, "work") }
