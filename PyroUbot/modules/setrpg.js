export const meta = {"title": "Setrpg", "description": "RPG Telegram: setrpg (saldo game tersimpan lokal per akun).", "usage": "{prefix}setrpg", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"rpgstatus","setrpg")}
