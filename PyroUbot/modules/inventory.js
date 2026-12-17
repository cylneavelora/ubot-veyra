export const meta = {"title": "Inventory", "description": "RPG Telegram: inventory (saldo game tersimpan lokal per akun).", "usage": "{prefix}inventory", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"inventory","inventory")}
