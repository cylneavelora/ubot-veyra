export const meta = {"title": "Me", "description": "RPG Telegram: me (saldo game tersimpan lokal per akun).", "usage": "{prefix}me", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"profile","me")}
