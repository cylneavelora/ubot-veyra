// Port fitur SUZUKA MD V4.5 ke Telegram Celine. Original source tidak dieksekusi.
import {runText} from './_suzuka_textcore.js'
export const meta={ title:"shortlink", category:'Suzuka Telegram • Teks & Informasi', emoji:'premium', description:"Adaptasi utilitas SUZUKA dengan output Telegram.", usage: '{prefix}shortlink [teks/argumen]' }
export async function run(ctx) {return runText(ctx,"shortlink")}
