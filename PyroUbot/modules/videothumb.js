// Port Telegram asli: videothumb; requires ffmpeg executable in server.
import {runMedia} from './_meymell_livecore.js'
export const meta = { title:"videothumb", category:'Media', emoji:'premium', aliases:[], description:'Reply video Telegram untuk videothumb; mendukung MTcute dan ffmpeg. Bukan format Live Photo iOS/WA.', usage:'{prefix}videothumb (reply video)' }
export async function run(ctx) {return runMedia(ctx,"videothumb")}
