import { runConvertedHandler } from './_meymell_bridge.js';

let handler = async (m, { text }) => {
	if (!text) return m.reply('Masukkan namamu!');

	m.reply(
		`
╭━━━°「 *Sifat ${text}* 」°━━━
┃
┃• Nama          : ${text}
┃• Ahlak Baik    : ${randomPersen()}
┃• Ahlak Buruk   : ${randomPersen()}
┃• Orang yang    : ${pickRandom(['Baik Hati', 'Sombong', 'Pelit', 'Dermawan', 'Rendah Hati', 'Rendah Diri', 'Pemalu', 'Penakut', 'Pengusil', 'Cengeng'])}
┃• Selalu        : ${pickRandom([
			'Rajin',
			'Malas',
			'Membantu',
			'Ngegosip',
			'Jail',
			'Gak jelas',
			'Shopping',
			'Chattan sama Doi',
			'Chattan di WA karena Jomblo',
			'Sedih',
			'Kesepian',
			'Bahagia',
			'Ngocok tiap hari',
		])}
┃• Kecerdasan    : ${randomPersen()}
┃• Kenakalan     : ${randomPersen()}
┃• Keberanian    : ${randomPersen()}
┃• Ketakutan     : ${randomPersen()}
╰━━━━━━━━━━━━━━━
`.trim()
	);
};

handler.help = ['ceksifat'];
handler.tags = ['fun'];
handler.command = /^ceksifat$/i;

function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

function randomPersen() {
	return (Math.random() * 100).toFixed(1) + '%';
}


export const meta = {
  "title": "Ceksifat",
  "description": "Fitur ceksifat",
  "category": "Fitur - fun",
  "usage": "{prefix}ceksifat [teks]",
  "emoji": "module"
};
export default function register({ registry }) {
 if (["ceksifat"].some(name => registry.get(name))) return;
 registry.register(["ceksifat"], async (ctx) => {
  return runConvertedHandler(handler, ctx, { originalCommand: "ceksifat", source: "fun/fun-ceksifat.js", groupOnly: false, originalCommands: ["ceksifat"] });
 }, { primary:"ceksifat", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji });
}
