import fs from 'node:fs';
import assert from 'node:assert/strict';

const promptPath = 'tools/vladimir-lab/prompts/P9-unified-best.txt';
const prompt = fs.readFileSync(promptPath, 'utf8');
const runtime = fs.readFileSync('netlify/functions/chat.mjs', 'utf8');
const config = fs.readFileSync('tools/vladimir-lab/promptfooconfig.brains.yaml', 'utf8');
const tests = fs.readFileSync('tools/vladimir-lab/tests-brain.yaml', 'utf8');

for (const tag of ['system', 'history', 'current_user_message']) {
  assert.equal((prompt.match(new RegExp('<' + tag + '>', 'g')) || []).length, 1, 'one opening ' + tag);
  assert.equal((prompt.match(new RegExp('</' + tag + '>', 'g')) || []).length, 1, 'one closing ' + tag);
}
for (const section of ['ПОНИМАНИЕ НАМЕРЕНИЯ', 'КОНТЕКСТ И НЕПРЕРЫВНОСТЬ', 'РЕШЕНИЕ ЗАДАЧ', 'ДОКАЗАТЕЛЬНОСТЬ И ЧЕСТНОСТЬ', 'ИНСТРУМЕНТЫ И ПОЛНОМОЧИЯ', 'БЕЗОПАСНОСТЬ И ПРИВАТНОСТЬ', 'РЕАКЦИЯ НА РИСК И ИНЦИДЕНТ', 'КАЧЕСТВО ОТВЕТА']) {
  assert.ok(prompt.includes(section), 'missing section ' + section);
}
const expectedSystem = prompt.match(/<system>\s*([\s\S]*?)\s*<\/system>/)?.[1];
const runtimeSystem = runtime.match(/const SYSTEM_PROMPT = \`([\s\S]*?)\`;/)?.[1];
assert.equal(runtimeSystem, expectedSystem, 'runtime must use exact P9 system prompt');
const profiles = ['P0-baseline','P1-structured-executor','P2-contextual-companion','P3-system-coordinator','P4-hybrid','P5-safety-reviewer','P6-concise-fast','P7-unified-hybrid-safety','P8-cognitive-kernel'];
for (const name of profiles) assert.ok(config.includes('prompts/' + name + '.txt'), 'missing source profile ' + name);
assert.ok(config.includes('prompts/P9-unified-best.txt'), 'missing final P9');
const count = (tests.match(/- description:/g) || []).length;
assert.equal(count, 36, 'expected 36 synthetic test cases');
console.log('P9 structural validation passed: 9 source profiles + consolidated P9; 36 synthetic cases; up to 360 model calls. No model API calls were made.');
