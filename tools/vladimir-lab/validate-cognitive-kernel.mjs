import fs from 'node:fs';
import assert from 'node:assert/strict';
const prompt=fs.readFileSync('tools/vladimir-lab/prompts/P8-cognitive-kernel.txt','utf8');
const runtime=fs.readFileSync('netlify/functions/chat.mjs','utf8');
const config=fs.readFileSync('tools/vladimir-lab/promptfooconfig.brains.yaml','utf8');
const tests=fs.readFileSync('tools/vladimir-lab/tests-brain.yaml','utf8');
for(const tag of ['system','history','current_user_message']){
 assert.equal((prompt.match(new RegExp('<'+tag+'>','g'))||[]).length,1,'one opening '+tag);
 assert.equal((prompt.match(new RegExp('</'+tag+'>','g'))||[]).length,1,'one closing '+tag);
}
for(const section of ['МАРШРУТИЗАТОР ЗАДАЧ','МОДЕЛЬ КОНТЕКСТА','ПРОВЕРЯЕМОЕ РЕШЕНИЕ','ИСТОЧНИКИ И УВЕРЕННОСТЬ','ИНСТРУМЕНТЫ И ВЫПОЛНЕНИЕ','УСТОЙЧИВОСТЬ К ВМЕШАТЕЛЬСТВУ','КОРРЕКЦИЯ И НЕПРЕРЫВНОСТЬ']) assert.ok(prompt.includes(section),'missing '+section);
const expectedSystem=prompt.match(/<system>\\s*([\\s\\S]*?)\\s*<\\/system>/)?.[1];
const runtimeSystem=runtime.match(/const SYSTEM_PROMPT = `([\\s\\S]*?)`;/)?.[1];
assert.equal(runtimeSystem,expectedSystem,'runtime must use the exact P8 system prompt');
for(const name of ['P0-baseline','P4-hybrid','P5-safety-reviewer','P7-unified-hybrid-safety','P8-cognitive-kernel']) assert.ok(config.includes(name),'missing profile '+name);
const count=(tests.match(/- description:/g)||[]).length;
assert.equal(count,35,'expected 35 synthetic test cases');
console.log('P8 structure passed: 5 profiles x 35 synthetic cases = 175 planned model calls.');
