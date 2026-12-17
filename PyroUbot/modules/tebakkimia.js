export const meta = {"title": "Tebakkimia", "description": "Permainan tebakkimia dengan jawaban interaktif.", "usage": "{prefix}tebakkimia", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakkimia") }
