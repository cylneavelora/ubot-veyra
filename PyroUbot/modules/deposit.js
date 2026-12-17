export const meta = {"title": "Deposit", "description": "RPG Telegram: deposit (saldo game tersimpan lokal per akun).", "usage": "{prefix}deposit <jumlah|all>", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"deposit","deposit")}
