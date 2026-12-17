// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/maker/autocrop.js
// WhatsApp libraries intentionally not bundled.
import { runMedia } from './_hosh_media.js'
export const meta = { title: "autocrop", category: "Hoshino \u2022 Media", description: "Pengolahan media Telegram melalui FFmpeg lokal, reply media asli.", usage: '{prefix}autocrop (reply media)'.trim(), emoji: 'premium' }
export async function run(ctx) { return runMedia(ctx, "autocrop") }
