export const meta = {"title": "Absen", "description": "Fitur absen pada Telegram, diadaptasi dari group/absen.js.", "category": "Group", "usage": "{prefix}absen", "emoji": "module"};
import { absen, incomingAbsen } from './_meymell_absen.js'; export async function run(ctx) { return absen(ctx,"absen") }

export default function register({ registry }) { if (!registry.get('absen')) return; registry.onIncoming(incomingAbsen, { module:'absen', name:'incoming-absen' }) }
