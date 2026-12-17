// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/clan/clanleaderboard.js
// WhatsApp libraries intentionally not bundled.
import { runClan } from './_hosh_clan.js'
export const meta = { title: "clanleaderboard", category: "Hoshino \u2022 Clan", description: "Sistem clan game dengan undangan ID Telegram, anggota dan peringkat persisten.", usage: '{prefix}clanleaderboard [opsi]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runClan(ctx, "clanleaderboard") }
