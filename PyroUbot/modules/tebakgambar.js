export const meta = {"title": "Tebakgambar", "description": "Permainan tebakgambar dengan jawaban interaktif.", "usage": "{prefix}tebakgambar", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakgambar") }
