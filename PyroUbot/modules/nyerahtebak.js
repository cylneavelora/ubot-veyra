export const meta = {"title": "Nyerahtebak", "description": "Fitur nyerahtebak untuk Telegram, diadaptasi dari ANYA-MD.", "usage": "{prefix}nyerahtebak", "category": "Game", "emoji": "module"};
import { answerQuiz } from './_meymell_quiz.js';
export async function run(ctx) {return answerQuiz(ctx,'',true)}
