// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/tools/lookup.js
// WhatsApp libraries intentionally not bundled.
import { runTool } from './_hosh_tools.js'
export const meta = { title: "lookup", category: "Hoshino \u2022 Online", description: "Utilitas Telegram dan informasi; API publik digunakan hanya ketika diperlukan.", usage: '{prefix}lookup [input]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runTool(ctx, "lookup") }
