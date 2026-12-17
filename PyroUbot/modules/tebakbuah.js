export const meta = {"title": "Tebakbuah", "description": "Permainan tebakbuah dengan jawaban interaktif.", "usage": "{prefix}tebakbuah", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakbuah") }
