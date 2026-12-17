// AQUA media effects ported with local FFmpeg. Does not impersonate original external image filters.
export const meta={hidden:true,title:'AQUA local media adapter',emoji:'premium'};
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {safe,say} from './_aqua_core.js';
const MAX=20*1024*1024;
async function bin(){try{const m=await import('ffmpeg-static');if(m.default)return m.default;}catch{}return 'ffmpeg'}
export function execute(exe,args,limit=80000){return new Promise((resolve,reject)=>{let stderr='',settled=false;const proc=spawn(exe,args,{stdio:['ignore','ignore','pipe']});const end=e=>{if(settled)return;settled=true;clearTimeout(t);e?reject(e):resolve()};const t=setTimeout(()=>{proc.kill('SIGKILL');end(Error('FFmpeg melebihi batas waktu.'))},limit);proc.stderr.on('data',b=>stderr=(stderr+b.toString()).slice(-600));proc.once('error',end);proc.once('close',c=>end(c===0?null:Error('FFmpeg: '+stderr.slice(-250))))})}
const filters={
 glitch:'scale=720:-2,noise=alls=22:allf=t+u,eq=contrast=1.2:saturation=1.3',
 'pixel-glitch':'scale=120:-2:flags=neighbor,scale=720:-2:flags=neighbor,noise=alls=15:allf=t',
 painting:'scale=720:-2,eq=saturation=1.5:contrast=1.2,unsharp=5:5:0.75',
 'foggy-glass':'scale=720:-2,gblur=sigma=7,eq=brightness=0.07:saturation=0.7',
 wetglass:'scale=720:-2,gblur=sigma=3,eq=saturation=1.08'
};
const audioFilters={nightcore:'asetrate=55125,aresample=44100',bass:'bass=g=7:f=95,alimiter=limit=0.9',slow:'atempo=0.8'};
async function source(c){const q=await c.client.getReplyTo(c.msg).catch(()=>null);if(!q?.media)throw Error('Reply foto atau audio Telegram dulu.');const m=q.media;const type=String(m.type||'').toLowerCase(),mime=String(m.mimeType||m.mime||'').toLowerCase();const bytes=await c.client.downloadAsBuffer(m);const b=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes||[]);if(b.length<100||b.length>MAX)throw Error('Media harus 100 byte sampai 20 MB');return {data:b,image:type==='photo'||type==='image'||mime.startsWith('image/'),audio:['audio','voice'].includes(type)||mime.startsWith('audio/'),video:type==='video'||mime.startsWith('video/')||type==='animation'} }
export async function runMedia(c,name){return safe(c,async()=>{
 const src=await source(c),isAudio=Object.hasOwn(audioFilters,name);if(isAudio&&!src.audio&&!src.video)throw Error('Reply audio atau video yang memiliki audio.');if(!isAudio&&!src.image)throw Error('Reply gambar/foto Telegram.');const tmp=await mkdtemp(path.join(tmpdir(),'aqua-celine-'));try{
 const input=path.join(tmp,'input.bin'),out=path.join(tmp,'output.'+(isAudio?'mp3':'jpg'));await writeFile(input,src.data);const base=['-hide_banner','-loglevel','error','-nostdin','-y','-threads','1','-filter_threads','1','-i',input];
 let args;if(isAudio)args=[...base,'-map','0:a:0','-vn','-af',audioFilters[name],'-c:a','libmp3lame','-b:a','128k',out];else args=[...base,'-map','0:v:0','-frames:v','1','-vf',filters[name],'-q:v','3',out];
 await execute(await bin(),args);const st=await stat(out);if(st.size<100||st.size>MAX)throw Error('Output kosong atau terlalu besar');const result=await readFile(out);const {InputMedia}=await import('@mtcute/node');const media=isAudio?InputMedia.audio(result,{fileName:name+'.mp3'}):InputMedia.photo(result,{fileName:name+'.jpg'});return await c.client.sendMedia(c.msg.chat.id,media,{replyTo:c.msg.id});
 }finally{await rm(tmp,{recursive:true,force:true}).catch(()=>{})}
})}
