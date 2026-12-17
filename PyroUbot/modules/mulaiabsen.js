export const meta = {"title": "Mulaiabsen", "description": "Fitur mulaiabsen pada Telegram, diadaptasi dari group/absen.js.", "category": "Group", "usage": "{prefix}mulaiabsen", "emoji": "module"};
import { absen } from './_meymell_absen.js'; export async function run(ctx) { return absen(ctx,"mulaiabsen") }
