export const meta = {"title": "Tebaklogo", "description": "Permainan tebaklogo dengan jawaban interaktif.", "usage": "{prefix}tebaklogo", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebaklogo") }
