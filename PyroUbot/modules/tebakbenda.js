export const meta = {"title": "Tebakbenda", "description": "Permainan tebakbenda dengan jawaban interaktif.", "usage": "{prefix}tebakbenda", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakbenda") }
