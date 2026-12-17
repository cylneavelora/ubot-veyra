// SUZUKA media port: local ffmpeg instead of WhatsApp APIs, uploads or unverified enhancers.
export const meta={hidden:true,title:'SUZUKA media helper',emoji:'premium'}
import {spawn} from 'node:child_process'
import {mkdtemp,writeFile,readFile,stat,rm} from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
const say=(c,t)=>c.client.sendText(c.msg.chat.id,String(t).slice(0,700),{replyTo:c.msg.id})
const MAX_INPUT=24*1024*1024
const MAX_OUTPUT=24*1024*1024
const FF=['-hide_banner','-nostdin','-loglevel','error','-y','-filter_threads','1','-threads','1']
export async function processFile(exe,args,timeout=90000){return new Promise((resolve,reject)=>{const p=spawn(exe,args,{stdio:['ignore','ignore','pipe']});let error='',done=false;const complete=(err)=>{if(done)return;done=true;clearTimeout(t);if(err)reject(err);else resolve()};const t=setTimeout(()=>{p.kill('SIGKILL');complete(Error(exe+' timeout'))},timeout);p.stderr.on('data',b=>error=(error+b.toString()).slice(-1400));p.on('error',complete);p.on('close',code=>complete(code===0?null:Error(exe+' code '+code+': '+error.slice(-240))))})}
async function send(c,kind,data,filename){const {InputMedia}=await import('@mtcute/node');let media;
 if(kind==='photo')media=InputMedia.photo(data,{fileName:filename});
 else if(kind==='video')media=InputMedia.video(data,{fileName:filename});
 else if(kind==='audio')media=InputMedia.audio(data,{fileName:filename});
 else if(kind==='gif')media=InputMedia.animation(data,{fileName:filename});
 else media=InputMedia.document(data,{fileName:filename,fileMime:kind==='gif'?'image/gif':'application/octet-stream'});
 return c.client.sendMedia(c.msg.chat.id,media,{replyTo:c.msg.id})}
async function source(c){const q=await c.client.getReplyTo(c.msg).catch(()=>null);if(!q?.media)throw Error('Reply gambar, video, atau audio Telegram.');let kind=String(q.media.type||'').toLowerCase(),mime=String(q.media.mimeType||q.media.mime||'').toLowerCase();let data=await c.client.downloadAsBuffer(q.media);let buf=Buffer.isBuffer(data)?data:Buffer.from(data||[]);if(buf.length<100||buf.length>MAX_INPUT)throw Error('Media harus 100 byte sampai 24 MB.');return {buf,kind,mime}}
function assertType(s,allowed){const image=['photo','image'].includes(s.kind)||s.mime.startsWith('image/');const video=['video','animation'].includes(s.kind)||s.mime.startsWith('video/');const audio=['audio','voice'].includes(s.kind)||s.mime.startsWith('audio/');if(allowed==='image'&&!image||allowed==='video'&&!video||allowed==='audio-video'&&!(audio||video))throw Error('Jenis media tidak cocok. Reply '+allowed+' Telegram.');return {image,video,audio}}
async function getOut(f){const st=await stat(f);if(st.size<100||st.size>MAX_OUTPUT)throw Error('Output kosong atau melebihi batas 24 MB.');return readFile(f)}
export async function runMedia(c,kind){let tmp='';try{
 const sourceData=await source(c)
 const allowed=['blur','caption','img2vid'].includes(kind)?'image':['tomp3'].includes(kind)?'audio-video':'video';assertType(sourceData,allowed)
 tmp=await mkdtemp(path.join(os.tmpdir(),'suzuka-celine-'))
 const inp=path.join(tmp,'input.bin'),out=path.join(tmp,'out')
 await writeFile(inp,sourceData.buf)
 let output,mime,filename,filter
 if(kind==='blur'){
  output=out+'.jpg';await processFile('ffmpeg',[...FF,'-i',inp,'-map','0:v:0','-frames:v','1','-vf','scale=960:960:force_original_aspect_ratio=decrease,gblur=sigma=10','-q:v','3',output],45000);mime='photo';filename='blur.jpg'
 }else if(kind==='caption'){
  let text=String(c.rawArgs||'').trim();if(!text||text.length>135)throw Error('Contoh: .caption TEKS (reply gambar; maks 135 karakter)');const txtfile=path.join(tmp,'caption.txt');await writeFile(txtfile,text);output=out+'.jpg';const v=`scale=w=960:h=960:force_original_aspect_ratio=decrease,drawtext=textfile=${txtfile}:fontsize=32:fontcolor=white:x=(w-text_w)/2:y=h-text_h-40:box=1:boxcolor=black@0.75:boxborderw=12`;await processFile('ffmpeg',[...FF,'-i',inp,'-map','0:v:0','-frames:v','1','-vf',v,'-q:v','3',output],45000);mime='photo';filename='caption.jpg'
 }else if(kind==='tomp3'){
  output=out+'.mp3';await processFile('ffmpeg',[...FF,'-i',inp,'-vn','-map','0:a:0','-c:a','libmp3lame','-b:a','128k',output],70000);mime='audio';filename='audio.mp3'
 }else if(kind==='togif'){
  output=out+'.gif';await processFile('ffmpeg',[...FF,'-i',inp,'-map','0:v:0','-t','5','-vf','fps=8,scale=360:-2:flags=lanczos','-loop','0',output],90000);mime='gif';filename='animasi.gif'
 }else if(kind==='img2vid'){
  output=out+'.mp4';await processFile('ffmpeg',[...FF,'-loop','1','-i',inp,'-t','3','-vf','scale=640:640:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=640:640:(ow-iw)/2:(oh-ih)/2,zoompan=z=min(zoom+0.0015\\,1.15):d=1:s=640x640:fps=15,format=yuv420p','-an','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-movflags','+faststart',output],75000);mime='video';filename='foto-gerak.mp4'
 }else if(['compressvid','hdvideo'].includes(kind)){
  output=out+'.mp4';filter=kind==='compressvid'?'scale=w=640:h=640:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p':'scale=w=1280:h=720:force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p';await processFile('ffmpeg',[...FF,'-i',inp,'-map','0:v:0','-map','0:a:0?','-vf',filter,'-c:v','libx264','-preset','ultrafast','-crf',kind==='compressvid'?'32':'22','-c:a','aac','-b:a','96k','-movflags','+faststart',output],100000);mime='video';filename=kind+'.mp4'
 }else throw Error('Unknown media feature')
 let bytes=await getOut(output)
 return send(c,mime,bytes,filename)
}catch(err){return say(c,'❌ '+String(err?.message||err).slice(0,420))}finally{if(tmp)await rm(tmp,{recursive:true,force:true}).catch(()=>{})}}
