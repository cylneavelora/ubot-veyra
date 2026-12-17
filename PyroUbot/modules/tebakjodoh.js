// NewAquaFreeV2 → Meymell Telegram; tebakjodoh. WA libraries are NOT imported.
import {playFun} from './_aqua_games.js'
export const meta = { title: "Tebakjodoh", category: 'AQUA • Hiburan', aliases: [], emoji: 'premium', description: "Permainan tebakjodoh; bukan prediksi sungguhan", usage: '{prefix}tebakjodoh' }
export async function run(ctx) { return playFun(ctx,"tebakjodoh"); }
