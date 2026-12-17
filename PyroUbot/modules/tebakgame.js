export const meta = {"title": "Tebakgame", "description": "Permainan tebakgame dengan jawaban interaktif.", "usage": "{prefix}tebakgame", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakgame") }
