// Hoshino AI Bot V2.4.1 → Meymell Telegram native port.
// Source feature: plugins/tools/textidentify.js
// WhatsApp libraries intentionally not bundled.
import { runTool } from './_hosh_tools.js'
export const meta = { title: "textidentify", category: "Hoshino \u2022 Tools", description: "Utilitas Telegram dan informasi; API publik digunakan hanya ketika diperlukan.", usage: '{prefix}textidentify [input]'.trim(), emoji: 'premium' }
export async function run(ctx) { return runTool(ctx, "textidentify") }
