export const meta = {"title": "Tebakanml", "description": "Permainan tebakanml dengan jawaban interaktif.", "usage": "{prefix}tebakanml", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebakanml") }
