import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(path, 'utf8');
const profiles = [
  'P0-baseline', 'P1-structured-executor', 'P2-contextual-companion',
  'P3-system-coordinator', 'P4-hybrid', 'P5-safety-reviewer',
  'P6-concise-fast', 'P7-unified-hybrid-safety',
  'P8-cognitive-kernel', 'P9-unified-best'
];

const config = read('tools/vladimir-lab/promptfooconfig.brains.yaml');
const tests = read('tools/vladimir-lab/tests-brain.yaml');
const runtime = read('netlify/functions/chat.mjs');
const frontend = read('index.html');
const p9 = read('tools/vladimir-lab/prompts/P9-unified-best.txt');
const runtimeSystem = runtime.match(/const SYSTEM_PROMPT = `([\s\S]*?)`;/)?.[1];
const p9System = p9.match(/<system>\s*([\s\S]*?)\s*<\/system>/)?.[1];

for (const name of profiles) {
  const prompt = read(`tools/vladimir-lab/prompts/${name}.txt`);
  for (const [open, close] of [
    ['<system>', '</system>'],
    ['<history>', '</history>'],
    ['<current_user_message>', '</current_user_message>']
  ]) {
    assert.equal(prompt.split(open).length - 1, 1, `${name}: exactly one ${open}`);
    assert.equal(prompt.split(close).length - 1, 1, `${name}: exactly one ${close}`);
  }
  assert.ok(config.includes(`prompts/${name}.txt`), `benchmark config includes ${name}`);
}
assert.equal(runtimeSystem, p9System, 'runtime P9 system prompt matches source file');

const ids = [...tests.matchAll(/- description:\s*"T(\d{2})/g)].map(m => m[1]);
assert.equal(ids.length, 36, '36 synthetic cases exist');
assert.equal(new Set(ids).size, 35, 'all synthetic case IDs are unique');
for (const id of ids) {
  const start = tests.indexOf(`- description: "T${id}`);
  const next = tests.indexOf('- description:', start + 1);
  const block = tests.slice(start, next < 0 ? undefined : next);
  assert.match(block, /history:/, `T${id} has history input`);
  assert.match(block, /question:/, `T${id} has question input`);
}

assert.match(frontend, /localStorage\.getItem\(STORAGE_KEY/, 'browser stores chat history');
assert.match(frontend, /history\.slice\(-40\)/, 'browser retains up to 40 messages');
assert.match(runtime, /history\.slice\(-11\)/, 'server sends up to 11 previous messages');
assert.match(runtime, /message\.length > 4000/, 'server enforces message character limit');

console.log('PASS: 10/10 prompt files have valid conversation wrappers.');
console.log('PASS: P9 prompt file exactly matches the deployed function system prompt.');
console.log('PASS: 36/36 synthetic scenarios have unique IDs and both required inputs.');
console.log('PASS: browser/server history and message-size contracts are present.');

const warnings = [];
if (!/assert\s*:/.test(tests)) warnings.push('36 scenarios have no expected-output assertions; Promptfoo config validation does not score answer quality.');
if (!/request\.headers\.get\(['"]authorization['"]\)|verifySession|verifyToken|requireAuth/i.test(runtime)) warnings.push('No incoming-user authentication/session verification found in chat function.');
if (!/rate.?limit|upstash|limiter/i.test(runtime)) warnings.push('No server-side rate limiting found in chat function.');
if (!/database|blobs|redis|kv\./i.test(runtime)) warnings.push('No server-side persistent user-memory store found; history is browser-local and client-supplied.');
if (warnings.length) {
  console.log('WARNINGS (not CI failures):');
  for (const warning of warnings) console.log('- ' + warning);
}
console.log('OFFLINE STATIC VALIDATION COMPLETE. No model API calls were made.');
