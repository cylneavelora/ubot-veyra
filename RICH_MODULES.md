# Rich UI + Auto Modules

## Control Bot

Control bot sekarang memakai **Rich Message** untuk `/start`, `/menu`, `/help`, `/status`, dan semua tombol menu bawaan.

Di private chat, menu baru memakai alur Live Rich:

1. `<tg-thinking>` / indikator loading.
2. Skeleton Rich kosong.
3. Judul dan isi/tabel muncul bertahap dengan `sendRichMessageDraft` + `draft_id` yang sama.
4. Pesan final dikirim dengan `sendRichMessage`.

Group/channel otomatis fallback ke final Rich Message karena draft streaming native ditujukan untuk private chat.

## Premium/custom emoji

UI bot memakai `<tg-emoji emoji-id="...">` dan `icon_custom_emoji_id` pada tombol. Recipient tidak perlu mengubah source atau memasang emoji sendiri. Tampilan akhir tetap mengikuti dukungan versi client Telegram yang dipakai recipient.

## Tambah fitur cukup dari folder modules

File `.js` kosong tidak ditampilkan di Help.

Jika kamu mengisi `PyroUbot/modules/info.js`, nama fitur otomatis menjadi **Info** dan command default otomatis menjadi `.info`.

Format paling simpel:

```js
export const meta = {
  description: 'Info akun.',
  usage: '.info',
  category: 'Umum',
  emoji: 'info'
}

export async function run({ msg }) {
  await msg.replyText('Hello dari info.js')
}
```

Tidak perlu memanggil `registry.register()` manual untuk format `run()` di atas.

### Format lama tetap didukung

```js
export default async function register({ registry, config, module }) {
  registry.register('info', async ({ msg }) => {
    await msg.replyText('Info')
  }, {
    description: 'Info akun',
    usage: '.info'
  })
}
```

### Metadata yang dikenali

- `description`
- `usage`
- `category`
- `title`
- `emoji`
- `aliases`
- `hidden`

Help otomatis membuat tombol per module, style button, custom emoji, detail command, kategori, dan cara pakai.

## Catatan userbot vs bot

Telegram **Rich Message / Live Rich Draft adalah Bot API UI**. Karena command di folder `modules/` dijalankan oleh akun userbot (MTProto), hasil command userbot tetap berupa message Telegram biasa kecuali logic module kamu mengirim lewat control bot. UI control bot sendiri sudah full Rich + Live Rich.

## MongoDB anti-timeout / local fallback

Versi ini tidak mematikan seluruh bot jika MongoDB Atlas sementara tidak bisa memilih primary (`ReplicaSetNoPrimary`) atau mengalami server selection timeout.

- Bot/control UI tetap boot memakai `data/local-db.json`.
- Koneksi Mongo dicoba ulang otomatis setiap 30 detik.
- Koneksi dipaksa IPv4 (`family: 4`) untuk menghindari masalah jaringan IPv6 pada beberapa hosting/Pterodactyl.
- Saat Mongo tersambung lagi, daftar userbot di-sync dan userbot yang belum online dicoba start otomatis tanpa restart panel.
- Prefix/vars/session yang berhasil dibaca dari Mongo dicache ke local fallback.

Command owner control bot:

- `/dbstatus` — cek MongoDB atau local fallback.
- `/prefix` — lihat prefix userbot online.
- `/setprefix USER_ID !` — ganti prefix dan update cache langsung.

Command userbot dari module `prefix.js`:

- `.prefix` — lihat prefix.
- `.setprefix !` — ganti prefix.
- `.setprefix reset` — reset ke `DEFAULT_PREFIX`.

Jika Atlas tetap tidak bisa diakses sama sekali dan local cache belum pernah berisi session userbot, control bot tetap hidup tetapi userbot baru dapat start setelah Atlas bisa diakses lagi atau cache session sudah tersedia.
