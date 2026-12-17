// NewAquaFreeV2 → Meymell Telegram; cekjelek. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Cekjelek", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan cekjelek; bukan prediksi sungguhan", usage: '{prefix}cekjelek' }
export async function run(ctx) { return playFun(ctx,"cekjelek"); }
