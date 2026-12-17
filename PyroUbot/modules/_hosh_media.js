import {guard,say,text} from './_hosh_core.js'
import {spawn} from 'node:child_process'
import {mkdtemp,writeFile,readFile,rm,stat} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
export const meta={hidden:true,emoji:'premium'}
const MAX=20*1024*1024
const base=['-hide_banner','-nostdin','-loglevel','error','-y','-threads','1','-filter_threads','1']
async function ffmpeg(args){return new Promise((res,rej)=>{const p=spawn('ffmpeg',[...base,...args],{stdio:['ignore','ignore','pipe']});let e='',done=false;const finish=err=>{if(done)return;done=true;clearTimeout(timer);if(err)rej(err);else res()};const timer=setTimeout(()=>{p.kill('SIGKILL');finish(Error('Timeout FFmpeg 80 detik'))},80000);p.stderr.on('data',b=>e=(e+b).slice(-1800));p.on('error',finish);p.on('close',code=>finish(code===0?null:Error('FFmpeg '+code+': '+e.slice(-250))))})}
async function media(c){const q=await c.client.getReplyTo(c.msg);if(!q?.media)throw Error('Reply foto, video, atau audio Telegram dulu.');let b=await c.client.downloadAsBuffer(q.media);b=Buffer.isBuffer(b)?b:Buffer.from(b||[]);if(b.length<100||b.length>MAX)throw Error('Media harus 100 byte–20 MB.');const type=String(q.media.type||'').toLowerCase(),mime=String(q.media.mimeType||'').toLowerCase();return {b,image:['photo','image'].includes(type)||mime.startsWith('image/'),video:['video','animation'].includes(type)||mime.startsWith('video/'),audio:['audio','voice'].includes(type)||mime.startsWith('audio/')}}
export function runMedia(c,k){return guard(c,async()=>{
 const m=await media(c),tmp=await mkdtemp(path.join(os.tmpdir(),'hoshino-'));
 try{const input=path.join(tmp,'source.bin'),out=path.join(tmp,'result');await writeFile(input,m.b);let output='',kind='photo',file='result.jpg',args=[];const vf={burikvid:'scale=320:-2,format=yuv420p',gepeng:'scale=iw:ih*0.65,setsar=1',lonjong:'scale=iw:ih*1.35,setsar=1',hd2:'scale=1280:1280:force_original_aspect_ratio=decrease',tojadul:'format=gray,eq=contrast=1.2:brightness=-0.07',flipimg:'hflip',rotate:'transpose=1',autocrop:'crop=iw*0.85:ih*0.85:(iw-ow)/2:(ih-oh)/2'}
 if(['toaudio','potongsound','tovn','audionoicereducer'].includes(k)){
  if(!(m.audio||m.video))throw Error('Reply video/audio');kind=k==='tovn'?'voice':'audio';file=k==='tovn'?'voice.ogg':'sound.mp3';output=out+path.extname(file);let v=[];if(k==='audionoicereducer')v=['-af','highpass=f=180,lowpass=f=6500,afftdn'];if(k==='potongsound'){const seconds=Math.max(1,Math.min(60,Number(text(c)||10)));v.push('-t',String(seconds))}args=['-i',input,'-vn','-map','0:a:0','-c:a',k==='tovn'?'libopus':'libmp3lame',...(k==='tovn'?['-b:a','48k']:['-b:a','128k']),...v,output]
 }else if(['burikvid','hdvid'].includes(k)){
  if(!m.video)throw Error('Reply video Telegram');kind='video';file='video.mp4';output=out+'.mp4';args=['-i',input,'-map','0:v:0','-map','0:a:0?','-t','20','-vf',k==='burikvid'?vf[k]:'scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2','-c:v','libx264','-preset','veryfast','-crf','29','-c:a','aac','-pix_fmt','yuv420p','-movflags','+faststart',output]
 }else if(k==='tovideo'){
  if(!m.image)throw Error('Reply gambar Telegram');kind='video';file='foto.mp4';output=out+'.mp4';args=['-loop','1','-i',input,'-t','3','-vf','scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=640:640:(ow-iw)/2:(oh-ih)/2,format=yuv420p','-an','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p',output]
 }else{
  if(!m.image)throw Error('Reply gambar Telegram');kind='photo';file='foto.jpg';output=out+'.jpg';if(k==='imgtopdf')throw Error('Konversi PDF belum aman di FFmpeg; gunakan modul .tofile untuk teks.')
  const filter=vf[k];if(!filter)throw Error('Filter belum tersedia');args=['-i',input,'-map','0:v:0','-frames:v','1','-vf',filter,'-q:v','3',output]
 }
 await ffmpeg(args);const st=await stat(output);if(st.size<100||st.size>MAX)throw Error('Output kosong/terlalu besar');const buf=await readFile(output);const {InputMedia}=await import('@mtcute/node');let payload;
 if(kind==='photo')payload=InputMedia.photo(buf,{fileName:file});else if(kind==='video')payload=InputMedia.video(buf,{fileName:file});else if(kind==='voice'&&typeof InputMedia.voice==='function')payload=InputMedia.voice(buf,{fileName:file});else payload=InputMedia.audio(buf,{fileName:file});
 return await c.client.sendMedia(c.msg.chat.id,payload,{replyTo:c.msg.id})
 }finally{await rm(tmp,{recursive:true,force:true}).catch(()=>{})}
})}
