// Port fitur SUZUKA MD V4.5 ke Telegram Celine. Original source tidak dieksekusi.
import {runGame} from './_suzuka_games.js'
export const meta={ title:"tebakepep", category:'Suzuka Telegram • Game', emoji:'premium', description:"Versi game teks interaktif untuk Telegram.", usage: '{prefix}tebakepep [jawaban/aksi]' }
export async function run(ctx) {return runGame(ctx,"tebakepep")}
