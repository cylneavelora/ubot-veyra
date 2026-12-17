import {guard,say,text,session,pick} from './_hosh_core.js'
export const meta={hidden:true,emoji:'premium'}
const key=c=>String(c.self?.id||'')+':'+String(c.msg?.chat?.id||'')
const W5=['malam','warna','pohon','surat','kursi','bunga','mimpi','teman','pintu','rumah','tebak','sabun','bulan','hujan','pasar','kapal','makan']
const hints=(a,b)=>[...a].map((v,i)=>v===b[i]?'🟩':b.includes(v)?'🟨':'⬛').join('')
const makeBoard=(r,c)=>Array.from({length:r},()=>Array(c).fill('·'))
function showBoard(g){return g.board.map(a=>a.join(' ')).join('\n')}
function checkC4(g,p){const a=g.board;for(let r=0;r<6;r++)for(let c=0;c<7;c++)for(const [dr,dc]of [[0,1],[1,0],[1,1],[1,-1]])if([0,1,2,3].every(n=>a[r+dr*n]?.[c+dc*n]===p))return true;return false}
function tttWin(b,p){return [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>line.every(x=>b[x]===p))}
export function runGame(c,type){return guard(c,async()=>{
 const arg=text(c).toLowerCase().trim();let g=session(c,type)
 if(arg==='stop'){session(c,type,null);return say(c,'Game '+type+' dihentikan.')}
 if(type==='wordle'){if(!g||arg==='start'){g={word:pick(W5),tries:6};session(c,type,g);return say(c,'WORDLE 5 huruf! Tebak dengan .wordle kata | kesempatan 6.')}if(!/^[a-z]{5}$/.test(arg))throw Error('Tebak lima huruf: .wordle malam');g.tries--;const out=hints(arg,g.word);if(arg===g.word||!g.tries){session(c,type,null);return say(c,out+'\n'+(arg===g.word?'Benar!':'Jawaban: '+g.word))}return say(c,out+'\nSisa tebakan: '+g.tries)}
 if(type==='connect4'){if(!g||arg==='start'){g={board:makeBoard(6,7),turn:'🔴',moves:0};session(c,type,g);return say(c,'Connect Four • lawan komputer (🔵)\n'+showBoard(g)+'\nKolom 1–7: .connect4 3')}
 const col=Number(arg)-1;if(!Number.isInteger(col)||col<0||col>6)throw Error('Gunakan .connect4 1 sampai 7');const drop=(col,p)=>{for(let row=5;row>=0;row--)if(g.board[row][col]==='·'){g.board[row][col]=p;g.moves++;return true}return false};if(!drop(col,'🔴'))throw Error('Kolom penuh');if(checkC4(g,'🔴')){session(c,type,null);return say(c,showBoard(g)+'\nKamu menang!')};if(g.moves===42){session(c,type,null);return say(c,'Seri!\n'+showBoard(g))};const valid=[0,1,2,3,4,5,6].filter(i=>g.board[0][i]==='·');let bc=pick(valid);drop(bc,'🔵');if(checkC4(g,'🔵')){session(c,type,null);return say(c,showBoard(g)+'\nKomputer menang!')};return say(c,showBoard(g)+'\nKomputer pilih '+(bc+1)+'. Giliranmu.')
 }
 if(type==='sos'){if(!g||arg==='start'){g={board:Array(9).fill('·'),turn:'S'};session(c,type,g);return say(c,'Game SOS 3x3. .sos 1 S atau .sos 2 O\n'+g.board.join(' '))}const m=arg.match(/^([1-9])\s+([so])$/i);if(!m)throw Error('Contoh .sos 5 S');const i=Number(m[1])-1;if(g.board[i]!=='·')throw Error('Kotak sudah terisi');g.board[i]=m[2].toUpperCase();const rows=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];const win=rows.some(a=>a.map(j=>g.board[j]).join('')==='SOS');if(win||g.board.every(x=>x!=='·'))session(c,type,null);return say(c,g.board.slice(0,3).join(' ')+'\n'+g.board.slice(3,6).join(' ')+'\n'+g.board.slice(6).join(' ')+'\n'+(win?'SOS berhasil!':g.board.every(x=>x!=='·')?'Papan penuh.':'Lanjut giliranmu.'))}
 if(type==='dice'||type==='dicecustom'){const a=arg.match(/^(\d{1,2})d(\d{1,3})$/i);const count=a?Number(a[1]):1,face=a?Number(a[2]):6;if(count>10||face<2||face>100||!Number.isInteger(face))throw Error('Contoh: .dicecustom 2d6, maksimal 10d100');const rolls=Array.from({length:count},()=>Math.ceil(Math.random()*face));return say(c,'🎲 '+rolls.join(', ')+' = '+rolls.reduce((x,y)=>x+y,0))}
 if(type==='riddle'){return say(c,'Gunakan .riddle (lihat soal) kemudian .riddle <jawaban>. Dataset quiz disediakan modul terpisah.')} 
 if(type==='battleshipmp'){if(!g||arg==='start'){g={ship:pick([1,2,3,4,5,6,7,8,9]),tried:[]};session(c,type,g);return say(c,'🚢 Kapal tersembunyi di grid 1–9. .battleshipmp 5')};let n=Number(arg);if(!Number.isInteger(n)||n<1||n>9)throw Error('Pilih nomor kotak 1–9');if(g.tried.includes(n))return say(c,'Sudah pernah ditebak: '+n);g.tried.push(n);const win=n===g.ship;if(win||g.tried.length>=6)session(c,type,null);return say(c,win?'🚢 Kena! Kapal tenggelam!':g.tried.length>=6?'Kesempatan habis. Kapal di '+g.ship:'Meleset! Sisa '+(6-g.tried.length)+' percobaan.')}
 throw Error('Game tidak tersedia')
})}
