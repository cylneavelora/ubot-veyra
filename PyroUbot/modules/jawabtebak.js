export const meta = {"title": "Jawabtebak", "description": "Jawab game tebak (juga mendukung jawaban pesan masuk).", "usage": "{prefix}jawabtebak <jawaban>", "category": "Game", "emoji": "module"};
import { answerQuiz, incomingAnswer } from './_meymell_quiz.js';
export async function run(ctx) {return answerQuiz(ctx,ctx.rawArgs)}
export default function register({registry}) {if(registry.get('jawabtebak'))return; registry.onIncoming(incomingAnswer,{module:'jawabtebak-incoming'});}
