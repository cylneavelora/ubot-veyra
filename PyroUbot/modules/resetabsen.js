export const meta = {"title": "Resetabsen", "description": "Fitur resetabsen pada Telegram, diadaptasi dari group/absen.js.", "category": "Group", "usage": "{prefix}resetabsen", "emoji": "module"};
import { absen } from './_meymell_absen.js'; export async function run(ctx) { return absen(ctx,"resetabsen") }
