import fs from 'node:fs';
import assert from 'node:assert/strict';
import chatHandler from '../../netlify/functions/chat.mjs';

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
assert.equal(new Set(ids).size, 36, 'all synthetic case IDs are unique');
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

async function callHandler(method, body, headers = {}) {
  const request = new Request('https://vladimir.test/.netlify/functions/chat', {
    method,
    headers,
    ...(body === undefined ? {} : { body })
  });
  return chatHandler(request);
}

const optionsResponse = await callHandler('OPTIONS');
assert.equal(optionsResponse.status, 204, 'OPTIONS preflight returns 204');
const getResponse = await callHandler('GET');
assert.equal(getResponse.status, 405, 'GET is rejected');
const malformedResponse = await callHandler('POST', '{broken', { 'content-type': 'application/json' });
assert.equal(malformedResponse.status, 400, 'malformed JSON is rejected');
const arrayResponse = await callHandler('POST', '[]', { 'content-type': 'application/json' });
assert.equal(arrayResponse.status, 400, 'array request body is rejected');
const emptyResponse = await callHandler('POST', '{}', { 'content-type': 'application/json' });
assert.equal(emptyResponse.status, 400, 'missing message is rejected');
const blankResponse = await callHandler('POST', JSON.stringify({ message: '   ' }), { 'content-type': 'application/json' });
assert.equal(blankResponse.status, 400, 'blank message is rejected');
const oversizedResponse = await callHandler('POST', JSON.stringify({ message: 'x'.repeat(4001) }), { 'content-type': 'application/json' });
assert.equal(oversizedResponse.status, 413, 'message over 4000 characters is rejected');
const bodyLimitResponse = await callHandler('POST', '{}', {
  'content-type': 'application/json',
  'content-length': '64001'
});
assert.equal(bodyLimitResponse.status, 413, 'declared body over 64 KB is rejected');
console.log('PASS: 8/8 chat-handler request validation checks completed without external API calls.');

console.log('OFFLINE VALIDATION COMPLETE. No model API calls were made.');
