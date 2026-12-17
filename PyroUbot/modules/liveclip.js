// Port Telegram asli: liveclip; requires ffmpeg executable in server.
import {runMedia} from './_meymell_livecore.js'
export const meta = { title:"liveclip", category:'Media', emoji:'premium', aliases:[], description:'Reply video Telegram untuk liveclip; mendukung MTcute dan ffmpeg. Bukan format Live Photo iOS/WA.', usage:'{prefix}liveclip (reply video)' }
export async function run(ctx) {return runMedia(ctx,"liveclip")}
