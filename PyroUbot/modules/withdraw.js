export const meta = {"title": "Withdraw", "description": "RPG Telegram: withdraw (saldo game tersimpan lokal per akun).", "usage": "{prefix}withdraw <jumlah|all>", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"withdraw","withdraw")}
