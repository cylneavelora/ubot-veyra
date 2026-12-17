export const meta = {"title": "Heal", "description": "RPG Telegram: heal (saldo game tersimpan lokal per akun).", "usage": "{prefix}heal", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"heal","heal")}
