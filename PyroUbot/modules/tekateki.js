export const meta = {"title": "Tekateki", "description": "Fitur tekateki pada Telegram, diadaptasi dari game/game-tekateki.js.", "category": "Game", "usage": "{prefix}tekateki", "emoji": "module"};
import { arcade } from './_meymell_arcade.js'; export async function run(ctx) { return arcade(ctx,"tekateki") }
