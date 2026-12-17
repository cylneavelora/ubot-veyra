// Port fitur SUZUKA MD V4.5 ke Telegram Celine. Original source tidak dieksekusi.
import {runMedia} from './_suzuka_media.js'
export const meta={ title:"caption", category:'Suzuka Telegram • Media', emoji:'premium', description:"Pemrosesan media lokal FFmpeg, bukan layanan AI.", usage: '{prefix}caption (reply media)' }
export async function run(ctx) {return runMedia(ctx,"caption")}
