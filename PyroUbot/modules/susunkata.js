export const meta = {"title": "Susunkata", "description": "Permainan susunkata dengan jawaban interaktif.", "usage": "{prefix}susunkata", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"susunkata") }
