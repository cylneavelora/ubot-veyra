export const meta = {
  title: 'Cek Nonton Bokep',
  description: 'Cek kebiasaan nonton bokep secara random versi hiburan.',
  usage: '{prefix}ceknontonbokep',
  category: 'Gabut',
  emoji: 'sparkle'
}

function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function displayName(self = {}) {
  if (self?.username) return `@${self.username}`

  return String(
    self.displayName ||
    [self.firstName, self.lastName].filter(Boolean).join(' ') ||
    self.id ||
    'Kamu'
  ).trim()
}

function pick(list = []) {
  return list[Math.floor(Math.random() * list.length)]
}

// Versi asli dari bot.js tetap dipertahankan, lalu ditambah banyak hasil baru.
const HASIL = [
  '⚠️ Jarang banget, mungkin 1 tahun sekali 😅',
  '😳 Sering, hampir tiap malam',
  '🤭 Pernah, tapi pura-pura lupa',
  '🚫 Tidak pernah, aku anak soleh/solehah',
  '😂 Nonton kalau lagi gabut',
  '📱 Punya koleksi sendiri di HP',
  '👀 Diam-diam nonton biar gak ketahuan',
  '🔥 Hampir tiap hari, udah kayak ritual',
  '🤐 Pernah kegep sama keluarga',
  '🙈 Sering, tapi pura-pura suci',
  '😇 Enggak pernah, beneran aman',
  '📀 Masih simpan DVD jadul',
  '💻 Streaming tiap weekend',
  '🕵️‍♂️ Suka nonton tapi pake mode penyamaran',
  '😴 Pernah ketiduran pas lagi nonton',
  '🤡 Sok-sokan bilang gak pernah',
  '💀 Udah kecanduan parah',
  '😅 Pernah tapi langsung tobat',
  '🤣 Suka share link ke temen',
  '👻 Nonton tapi takut dosa',
  '📵 Hapus history tiap habis nonton',
  '🧹 Browser selalu mode incognito',
  '🔕 Volume kecil banget biar aman',
  '⌛ Niatnya sebentar, malah lama',
  '📲 Ada folder rahasia tapi bilang isinya tugas',
  '😬 Panik kalau ada yang pinjam HP',
  '🕶️ Aktifkan mode gelap biar makin aman',
  '🫣 Tutup layar cepat kalau ada suara langkah',
  '⏰ Nonton pas semua orang tidur',
  '📶 Boros kuota gara-gara video',
  '🔍 Lebih jago cari video daripada tugas',
  '😌 Bilang “terakhir”, tapi bohong',
  '🧠 Hafal judul tapi lupa niat awal',
  '🤥 Ngeles kalau ditanya riwayat pencarian',
  '🙏 Habis nonton langsung istighfar',
  '🧐 Penasaran doang… tapi keterusan',
  '🧃 Sambil ngemil biar santai',
  '🛌 Posisi strategis biar aman',
  '😆 Ketawa sendiri pas adegan absurd',
  '📉 Produktivitas menurun drastis',
  '🚪 Kunci pintu walau sendirian',
  '🤯 Niat tidur malah overthinking',
  '🫠 Tau salah tapi diulang lagi',
  '🎭 Di luar alim, di dalam browser liar',
  '🧍‍♂️ Cuma nonton, gak ngapa-ngapain… katanya',
  '📛 History bersih tapi cache penuh',
  '💡 Tiba-tiba khatam shortcut keyboard',
  '😵 Buka satu video, lanjut sepuluh',
  '🛐 Janji terakhir ke diri sendiri (lagi)',
  '📱 HP panas tapi hati berdebar',

  // Tambahan random baru.
  '🌙 Katanya mau tidur cepat, malah buka browser dulu',
  '🧼 History bersih banget sampai mencurigakan',
  '📡 Wi-Fi lemot langsung emosi sendiri',
  '🔐 Browser dikunci lebih rapat daripada aplikasi bank',
  '🧩 Selalu punya alasan kenapa tab incognito kebuka',
  '🫥 Kalau ditanya langsung pura-pura gak dengar',
  '👓 Nonton sebentar katanya, tahu-tahu jam sudah lewat',
  '🔋 Baterai 10% masih dipaksa bertahan',
  '📴 Begitu ada orang datang langsung layar mati',
  '🛜 Kalau Wi-Fi mati suasana hati ikut mati',
  '🗂️ Folder download namanya dibuat seolah-olah tugas',
  '😶 Mode tanpa ekspresi biar gak ketahuan',
  '🎧 Headset jadi perlengkapan wajib malam hari',
  '🕛 Jam aktifnya mencurigakan: lewat tengah malam',
  '🧯 Panik sendiri kalau browser tiba-tiba crash',
  '📚 Katanya belajar online, tab sebelah mencurigakan',
  '🌚 Mode gelap bukan gaya, tapi strategi',
  '🧭 Browser selalu siap dengan tab cadangan',
  '🫡 Begitu selesai langsung kembali sok produktif',
  '🙃 Berkali-kali bilang mau berhenti, besok lupa lagi',
  '🧠 Algoritma browser sampai hafal kebiasaanmu',
  '📲 Notifikasi masuk sedikit saja langsung kaget',
  '🔎 Riwayat pencarian lebih rahasia dari password Wi-Fi',
  '📦 Folder “Dokumen Penting” isinya dipertanyakan',
  '🛏️ Rebahan lima menit berubah jadi sesi panjang',
  '🧹 Rajin bersihin cache, tapi cuma bagian tertentu',
  '🪫 Charger jadi partner setia pas malam',
  '🤫 Volume satu persen tapi tetap takut kedengeran',
  '🚨 Suara pintu kebuka bikin refleks ganti aplikasi',
  '💻 Laptop panas dikira lagi render, padahal bukan',
  '🗃️ Bookmark rapi banget tapi gak pernah dibahas',
  '🎭 Depan orang bilang gak ngerti, sendirian jadi ahli',
  '📱 Screen time browser lebih tinggi dari aplikasi lain',
  '🧏‍♂️ Headset dicabut mendadak langsung panik',
  '🕵️ Browser private sudah jadi rumah kedua',
  '⌚ Waktu terasa cepat kalau sudah buka satu link',
  '📖 Katanya baca artikel, kok tabnya cepat ditutup',
  '🧪 Cuma “riset”, tapi risetnya rutin banget',
  '🧊 Ekspresi tetap dingin walau tab browser panas',
  '🫢 Hampir ketahuan, sejak itu jadi makin waspada',
  '📵 Auto-rotate dimatikan demi keamanan katanya',
  '🧿 Selalu cek sekitar dulu sebelum buka browser',
  '🛑 Kalau ada orang mendekat langsung pencet home',
  '🧳 File dipindah-pindah biar gak gampang ketemu',
  '🧹 Incognito ditutup, lalu dicek lagi takut masih kebuka',
  '📡 Sinyal full bikin godaan makin besar',
  '🪟 Banyak tab dibuka tapi cuma satu yang dirahasiakan',
  '🤐 Ditanya teman cuma jawab “gak tau” sambil senyum',
  '🥷 Skill pindah aplikasi sudah level ninja',
  '🎯 Selalu bilang kebetulan, padahal pencariannya spesifik',
  '🧾 Browser history kosong melompong setiap pagi',
  '🪄 Sekali ada orang datang, semua jejak mendadak hilang',
  '🧠 Ingat link aneh, tapi lupa deadline tugas',
  '📱 HP ditaruh telungkup tiap ada orang lewat',
  '🧸 Selalu pilih waktu rumah lagi sepi',
  '😵‍💫 Niat lima menit, ujung-ujungnya lupa waktu',
  '☕ Kopi belum habis, kuota sudah berkurang banyak',
  '🧱 Privacy screen dianggap investasi penting',
  '📳 Getar notifikasi saja cukup bikin jantung deg-degan',
  '🌐 Browser kedua dipasang khusus “jaga-jaga”',
  '🧰 Shortcut close tab sudah refleks tanpa mikir',
  '🌀 Satu rekomendasi masuk, lanjut muter ke mana-mana',
  '🎮 Bilang lagi main game supaya gak ditanya-tanya',
  '🔒 Galeri dikunci meski katanya gak ada apa-apa',
  '💾 Storage penuh tapi bingung file apa yang makan tempat',
  '📶 Kuota malam selalu habis lebih cepat',
  '🕶️ Incognito dibuka lebih sering daripada tab biasa',
  '🤹 Bisa pindah tab dalam sepersekian detik',
  '🫣 Lihat orang pegang HP sendiri saja ikut waswas',
  '💭 Kadang kepikiran link lama yang sudah dihapus',
  '🚪 Dengar langkah kaki langsung refleks kunci layar',
  '🔐 Password HP diganti setelah pernah hampir ketahuan',
  '📂 Nama folder makin kreatif demi penyamaran',
  '⏳ Bilang cuma sebentar, tapi jam jalan terus',
  '📉 Besoknya ngantuk karena tidur terlalu malam',
  '🧽 Browser bersih, tapi rekomendasi tetap membongkar semuanya',
  '🎧 Headset selalu dicek dua kali sebelum play',
  '😶‍🌫️ Selesai nonton langsung pura-pura tidur',
  '📱 Brightness diturunin sampai hampir gak kelihatan',
  '🛰️ VPN nyala terus katanya buat privasi umum',
  '🙄 Kalau ketahuan riwayat aneh langsung salahkan iklan',
  '📦 File random diberi nama angka biar gak mencurigakan',
  '🤔 Selalu bilang “cuma penasaran”, tapi penasaran tiap hari',
  '🛌 Selimut jadi benteng pertahanan utama',
  '🌃 Aktivitas browser paling ramai justru tengah malam',
  '🔕 Mode jangan ganggu aktif sebelum mulai browsing',
  '📲 Begitu selesai langsung buka aplikasi lain sebagai alibi',
  '🧠 Sudah hafal cara bersihin jejak dalam beberapa detik',
  '😂 Teman bercanda soal bokep, kamu ketawanya paling paham',
  '🧹 Sering bersihin recent apps tanpa alasan jelas',
  '📡 Kalau internet cepat, godaannya makin susah ditahan',
  '🫠 Setelah selesai bilang menyesal, tapi besok terulang',
  '😇 Hasil kali ini: aman, cuma jadi korban fitnah random bot',
  '✅ Bersih total, browsermu mungkin memang cuma buat belajar',
  '🪽 Jarang banget, hasil random ini malah nuduh sembarangan',
  '🌿 Santai, kali ini bot bilang kamu aman dari kebiasaan itu',
  '🤣 Bot curiga, tapi belum punya bukti kuat',
  '🔍 Tingkat kecurigaan: tinggi, bukti: nihil',
  '🎲 Hasil random hari ini: mungkin iya, mungkin juga enggak',
  '🧿 Aura browser rahasia terdeteksi… atau botnya ngarang',
  '🤖 Sistem bingung baca kebiasaanmu, terlalu misterius',
  '🧪 Hasil pemeriksaan: 99% bercanda, 1% mencurigakan'
]

export async function run({ self, rich }) {
  const name = displayName(self)
  const result = pick(HASIL)

  return rich.reply(`
<h2>${rich.emoji('sparkle')} CEK SERING NONTON BOKEP</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Untuk</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('stats')} Mode</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('premium')} ${esc(result)}</blockquote>
<footer>${rich.emoji('sparkle')} MEYMELL • FUN MODE</footer>`, {
    title: 'Cek Nonton Bokep',
    description: 'Hasil random versi hiburan.'
  })
}

export default function register({ registry }) {
  registry.register('ceknontonbokep', run, {
    primary: 'ceknontonbokep',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
