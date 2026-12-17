// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/rpg/use.js
// WhatsApp libraries intentionally not bundled.
import { runRPG } from './_hosh_rpg.js'
export const meta = { title: "use", category: "Hoshino \u2022 RPG", description: "RPG ekonomi virtual dengan saldo, item, energi, cooldown dan progres tersimpan terpisah.", usage: '{prefix}use [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runRPG(ctx, "use") }
