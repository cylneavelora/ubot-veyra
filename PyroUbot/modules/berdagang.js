export const meta = {"title": "Berdagang", "description": "RPG Telegram: berdagang (saldo game tersimpan lokal per akun).", "usage": "{prefix}berdagang", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"trade","berdagang")}
