// NewAquaFreeV2 → Meymell Telegram; cekwibu. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Cekwibu", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan cekwibu; bukan prediksi sungguhan", usage: '{prefix}cekwibu' }
export async function run(ctx) { return playFun(ctx,"cekwibu"); }
