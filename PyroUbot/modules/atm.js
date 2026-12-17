export const meta = {"title": "Atm", "description": "RPG Telegram: atm (saldo game tersimpan lokal per akun).", "usage": "{prefix}atm", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"bank","atm")}
