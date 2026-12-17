export const meta = {"title": "Buy", "description": "RPG Telegram: buy (saldo game tersimpan lokal per akun).", "usage": "{prefix}buy <item> <jumlah>", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"buy","buy")}
