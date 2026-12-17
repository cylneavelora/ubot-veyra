export const meta = {"title": "Siapakahaku", "description": "Permainan siapakahaku dengan jawaban interaktif.", "usage": "{prefix}siapakahaku", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"siapakahaku") }
