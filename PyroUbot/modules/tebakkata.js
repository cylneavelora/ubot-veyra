export const meta = {"title": "Tebakkata", "description": "Fitur tebakkata pada Telegram, diadaptasi dari game/game-tebakkata.js.", "category": "Game", "usage": "{prefix}tebakkata", "emoji": "module"};
import { arcade } from './_meymell_arcade.js'; export async function run(ctx) { return arcade(ctx,"tebakkata") }
