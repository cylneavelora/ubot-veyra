export const meta = {"title": "Total Fitur", "description": "Menghitung command Telegram yang terdaftar.", "category": "Fitur - info", "usage": "{prefix}totalfitur", "emoji": "info"};
export default function register({ registry }) {
 if (["totalfitur"].some(name => registry.get(name))) return;
 registry.register(["totalfitur"], async ctx => {
   const rows=registry.list(); const unique=new Set(rows.map(x=>x.primary||x.name)); return ctx.client.sendText(ctx.msg.chat.id, `📚 USERBOT CELINE\nModul command: ${unique.size}\nNama command/alias: ${rows.length}`, {replyTo:ctx.msg.id})
 }, {primary:"totalfitur",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
