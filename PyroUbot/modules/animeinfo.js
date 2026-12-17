import { runConvertedHandler } from './_meymell_bridge.js';

const fetch = (...args) => globalThis.fetch(...args);


var handler = async (m, { conn, text }) => {
    if (!text) throw `*Masukan Judul Anime Yang Ingin Kamu Cari !*`;

    let res = await fetch('https://api.jikan.moe/v4/anime?q=' + text);

    if (!res.ok) throw 'Tidak Ditemukan';

    let json = await res.json();
    let animeData = json.data[0];

    if (!animeData) throw 'Anime tidak ditemukan.';

    let {
        title_japanese,
        url,
        type,
        score,
        members,
        status,
        synopsis,
        favorites,
        images,
        genres,
    } = animeData;

    let genreList = genres.map((genre) => genre.name).join(', ');

    let animeingfo = `
Title: ${title_japanese}
Type: ${type}
Genres: ${genreList}
Score: ${score}
Members: ${members}
Status: ${status}
Favorites: ${favorites}
URL: ${url}
Synopsis: ${synopsis}
`;

    conn.sendFile(m.chat, images.jpg.image_url, 'anjime.jpg', `*ANIME INFO*\n` + animeingfo, m);
};

handler.help = ['animeinfo <anime>'];
handler.tags = ['internet'];
handler.command = /^(animeinfo)$/i;

handler.register = true


export const meta = {
  "title": "Animeinfo",
  "description": "Fitur animeinfo",
  "category": "Fitur - anime",
  "usage": "{prefix}animeinfo [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["animeinfo"].some(name => registry.get(name))) return;
 registry.register(["animeinfo"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "animeinfo", source: "anime/anime-info.js", groupOnly: false, originalCommands: ["animeinfo"] });
 }, { primary:"animeinfo", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
