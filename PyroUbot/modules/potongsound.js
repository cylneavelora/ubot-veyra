// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/tools/potongsound.js
// WhatsApp libraries intentionally not bundled.
import { runMedia } from './_hosh_media.js'
export const meta = { title: "potongsound", category: "Hoshino \u2022 Media", description: "Pengolahan media Telegram melalui FFmpeg lokal, reply media asli.", usage: '{prefix}potongsound (reply media)'.trim(), emoji: 'premium' }
export async function run(ctx) { return runMedia(ctx, "potongsound") }
