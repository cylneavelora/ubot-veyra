export const meta = {"title": "Tebaktebakan", "description": "Permainan tebaktebakan dengan jawaban interaktif.", "usage": "{prefix}tebaktebakan", "category": "Game", "emoji": "module"};
import { startQuiz } from './_meymell_quiz.js';
export async function run(ctx) { return startQuiz(ctx,"tebaktebakan") }
