export const meta = {"title": "Tebaklirik", "description": "Permainan tebaklirik dengan jawaban interaktif.", "usage": "{prefix}tebaklirik", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebaklirik") }
