// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/clan/clancreate.js
// WhatsApp libraries intentionally not bundled.
import { runClan } from './_hosh_clan.js'
export const meta = { title: "clancreate", category: "Hoshino \u2022 Clan", description: "Sistem clan game dengan undangan ID Telegram, anggota dan peringkat persisten.", usage: '{prefix}clancreate [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runClan(ctx, "clancreate") }
