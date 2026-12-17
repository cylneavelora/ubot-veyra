// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/tools/getpaste.js
// WhatsApp libraries intentionally not bundled.
import { runTool } from './_hosh_tools.js'
export const meta = { title: "getpaste", category: "Hoshino \u2022 Online", description: "Utilitas Telegram dan informasi; API publik digunakan hanya ketika diperlukan.", usage: '{prefix}getpaste [input]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runTool(ctx, "getpaste") }
