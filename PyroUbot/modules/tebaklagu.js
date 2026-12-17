export const meta = {"title": "Tebaklagu", "description": "Permainan tebaklagu dengan jawaban interaktif.", "usage": "{prefix}tebaklagu", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebaklagu") }
