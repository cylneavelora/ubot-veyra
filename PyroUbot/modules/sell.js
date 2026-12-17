export const meta = {"title": "Sell", "description": "RPG Telegram: sell (saldo game tersimpan lokal per akun).", "usage": "{prefix}sell <item> <jumlah>", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"sell","sell")}
