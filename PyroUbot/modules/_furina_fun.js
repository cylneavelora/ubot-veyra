export const meta = { hidden: true, title: 'Internal FURINA', description: 'Bukan command' }
import { premiumSend } from './_furina_premium.js'
import { createHash,randomInt } from 'node:crypto'
const msg=(ctx,t)=>premiumSend(ctx,t,'star')
const quotes={
 quotesanime:['Semangat seorang pahlawan dimulai dari keputusan kecil untuk mencoba.','Bahkan petualang terhebat pernah belajar berjalan.','Pertemanan adalah kekuatan yang tidak bisa diukur angka.'],
 quotesbacot:['Kalau banyak rencana, mulai dari satu yang benar-benar dikerjakan.','Komentar boleh panjang, tetapi bukti lebih berbicara.','Jago ngomong itu bonus; jago bertindak itu hasil.'],
 quotesbucin:['Dekatmu membuat hari biasa terasa istimewa.','Aku tidak mencari yang sempurna, aku ingin yang saling belajar.','Rindu kadang cuma cara hati menyapa.'],
 quotesmotivasi:['Kemajuan kecil tetap kemajuan.','Istirahat bukan berarti menyerah.','Hari ini kamu punya kesempatan memperbaiki satu hal.'],
 quotesgalau:['Tidak semua yang dirindukan perlu dikejar kembali.','Menerima kenyataan membutuhkan waktu.','Ada cerita yang cukup disimpan sebagai pelajaran.'],
 quotesgombal:['Kalau kamu kalender, aku ingin setiap hariku bersamamu.','Kamu seperti Wi-Fi, bikin hati ingin terkoneksi.','Boleh pinjam senyummu buat memperbaiki hariku?'],
 quoteshacker:['Cadangan data adalah bentuk kasih sayang pada dirimu di masa depan.','Keamanan terbaik dimulai dari memperbarui sistem.','Password panjang lebih berguna daripada alasan panjang.'],
 quotesbijak:['Mendengarkan adalah bentuk penghormatan.','Keputusan baik membutuhkan informasi yang cukup.','Jangan menilai seluruh cerita dari satu halaman.'],
 quote:['Konsistensi mengubah rencana menjadi hasil.','Rasa penasaran adalah awal sebuah pengetahuan.','Keberanian sering dimulai dari langkah kecil.'],
 quotes:['Memaafkan tidak sama dengan melupakan pelajaran.','Orang berkembang dengan belajar dari kesalahan.','Kebaikan kecil bisa berarti besar untuk orang lain.']
}
export async function localQuote(ctx,type){
 const list=quotes[type]||quotes.quote;return msg(ctx,`✨ ${type.toUpperCase()}\n\n“${list[randomInt(list.length)]}”`)
}
const labels={handsomecheck:'Kegantengan',beautifulcheck:'Kecantikan',charactercheck:'Karakter positif',awesomecheck:'Kehebatan',greatcheck:'Kegigihan',cutecheck:'Kelucuan',prettycheck:'Pesona',lovelycheck:'Keromantisan',uglycheck:'Keunikan',stupidcheck:'Kecerobohan',hotcheck:'Karisma',evilcheck:'Kenakalan',coolcheck:'Kekerenan',waifucheck:'Aura karakter anime'}
export async function funRate(ctx,type){
 const name=String(ctx.rawArgs||ctx.self?.firstName||'Kamu').trim().slice(0,80)
 const key=`${type}:${name}:${new Date().toISOString().slice(0,10)}`
 const score=createHash('sha256').update(key).digest().readUInt16BE(0)%101
 return msg(ctx,`🌟 ${labels[type]||type}\n👤 ${name}\n🎲 ${score}/100\n\nHanya hiburan, bukan penilaian sungguhan.`)
}
