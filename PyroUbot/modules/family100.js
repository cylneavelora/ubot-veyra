export const meta = {"title": "Family100", "description": "Permainan family100 dengan jawaban interaktif.", "usage": "{prefix}family100", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"family100") }
