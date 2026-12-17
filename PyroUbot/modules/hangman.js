export const meta = {"title": "Hangman", "description": "Fitur hangman pada Telegram, diadaptasi dari game/game-hangman.js.", "category": "Game", "usage": "{prefix}hangman", "emoji": "module"};
import { arcade } from './_meymell_arcade.js'; export async function run(ctx) { return arcade(ctx,"hangman") }
