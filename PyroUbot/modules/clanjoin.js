// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/clan/clanjoin.js
// WhatsApp libraries intentionally not bundled.
import { runClan } from './_hosh_clan.js'
export const meta = { title: "clanjoin", category: "Hoshino \u2022 Clan", description: "Sistem clan game dengan undangan ID Telegram, anggota dan peringkat persisten.", usage: '{prefix}clanjoin [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runClan(ctx, "clanjoin") }
