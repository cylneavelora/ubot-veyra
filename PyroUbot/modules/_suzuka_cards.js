// SUZUKA style mock card makers, inspired by WA canvas commands. Marked DEMO.
export const meta={hidden:true,title:'SUZUKA card helper',emoji:'premium'}
import os from 'node:os'
import path from 'node:path'
import {writeFile,readFile,mkdtemp,rm,stat} from 'node:fs/promises'
import {processFile} from './_suzuka_media.js'
const styles={
 callandro:['ANDROID CALL','0x152d24','0x65ffa9'],callios:['iOS CALL','0x162037','0x99cbff'],
 fakech:['CHANNEL PREVIEW','0x162947','0x65cfff'],fakegc:['GROUP PREVIEW','0x251831','0xf9a4ec'],
 faketele:['TELEGRAM MESSAGE','0x162c44','0x79c9ff'],fakeml:['MOBA PROFILE MOCK','0x302224','0xffcf75'],
 memepolisi:['POLICE MEME','0x1d2945','0xf6b061'],igstory:['STORY MOCK','0x2a1935','0xffaadd']}
export async function runCard(c,kind){let dir='';try{const [title,bg,accent]=styles[kind]||[];if(!title)throw Error('Template tidak tersedia');const content=String(c.rawArgs||'').trim();if(!content||content.length>100)throw Error('Contoh: .'+kind+' Celine (1–100 karakter)');dir=await mkdtemp(path.join(os.tmpdir(),'celine-suzuka-card-'));const name=path.join(dir,'text.txt'),t=path.join(dir,'title.txt'),demo=path.join(dir,'demo.txt'),out=path.join(dir,'card.png');await Promise.all([writeFile(name,content.replace(/\s+/g,' ')),writeFile(t,title),writeFile(demo,'FICTIONAL MOCKUP - NOT A REAL SCREENSHOT')]);let filter=`drawbox=x=50:y=90:w=860:h=330:color=0x000000@0.32:t=fill,drawbox=x=50:y=90:w=10:h=330:color=${accent}:t=fill,drawtext=textfile=${t}:fontsize=46:fontcolor=${accent}:x=92:y=130,drawtext=textfile=${name}:fontsize=54:fontcolor=white:x=92:y=245,drawtext=textfile=${demo}:fontsize=20:fontcolor=white@0.75:x=92:y=455`;await processFile('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-y','-f','lavfi','-i',`color=c=${bg}:s=960x540:d=1`,'-vf',filter,'-frames:v','1','-update','1',out],45000);const st=await stat(out);if(st.size<200||st.size>8e6)throw Error('Output kartu tidak valid');const {InputMedia}=await import('@mtcute/node');return c.client.sendMedia(c.msg.chat.id,InputMedia.photo(await readFile(out),{fileName:kind+'.png'}),{replyTo:c.msg.id})}catch(e){return c.client.sendText(c.msg.chat.id,'❌ '+String(e?.message||e).slice(0,250),{replyTo:c.msg.id})}finally{if(dir)await rm(dir,{force:true,recursive:true}).catch(()=>{})}}
