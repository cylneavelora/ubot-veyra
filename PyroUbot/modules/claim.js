export const meta = {"title": "Claim", "description": "RPG Telegram: claim (saldo game tersimpan lokal per akun).", "usage": "{prefix}claim", "category": "RPG", "emoji": "module"};
import { perform } from './_meymell_rpg.js';
export async function run(ctx) {return perform(ctx,"claim","claim")}
