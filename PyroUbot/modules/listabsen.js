export const meta = {"title": "Listabsen", "description": "Fitur listabsen pada Telegram, diadaptasi dari group/absen.js.", "category": "Group", "usage": "{prefix}listabsen", "emoji": "module"};
import { absen } from './_meymell_absen.js'; export async function run(ctx) { return absen(ctx,"listabsen") }
