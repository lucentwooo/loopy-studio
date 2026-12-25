// Claude Code / Codex as the chat service: prompt building, tool-call parsing, and runs against stand-in programs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'loopy-cli-'));
process.env.LB_DATA_DIR = path.join(tmp, 'data');
process.env.LB_ENV_FILE = path.join(tmp, '.env.local');
delete process.env.OPENROUTER_API_KEY;

// Stand-ins for the real programs. Each records its arguments and stdin, then answers like the real one.
function fakeBin(name, body) {
  const f = path.join(tmp, name);
  fs.writeFileSync(f, `#!/bin/sh\nprintf '%s\\n' "$@" > "${f}.args"\ncat > "${f}.stdin"\n${body}\n`, { mode: 0o755 });
  return f;
}
const claudeReply = (text) => [
  { type: 'system', subtype: 'init', model: 'claude-test' },
  { type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } },
  { type: 'result', subtype: 'success', is_error: false, result: text, usage: { input_tokens: 5, output_tokens: 3 } },
].map((e) => JSON.stringify(e)).join('\n');

const { buildPrompt, parseToolReply, cliChat, resetCliStatus } = await import('../lib/llm-cli.js');
const { aiProvider, requireAi } = await import('../lib/llm.js');

test('buildPrompt: one user turn is the prompt; system and rules go to system', () => {
  const r = buildPrompt([{ role: 'system', content: 'Be brief.' }, { role: 'user', content: 'Hi' }], { json: true });
  assert.equal(r.prompt, 'Hi');
  assert.match(r.system, /Be brief\./);
  assert.match(r.system, /valid JSON only/);
  assert.match(r.system, /do not run commands/);
});

test('buildPrompt: history with tool calls and results is written out; images kept', () => {
  const r = buildPrompt([
    { role: 'user', content: [{ type: 'text', text: 'Look' }, { type: 'image_url', image_url: { url: 'data:image/png;base64,AAAA' } }] },
    { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'find', arguments: '{"q":"x"}' } }] },
    { role: 'tool', tool_call_id: 'c1', content: 'found it' },
  ], { tools: [{ type: 'function', function: { name: 'find', description: 'Find', parameters: { type: 'object' } } }] });
  assert.match(r.prompt, /\[assistant called tools\][\s\S]*"name":"find"/);
  assert.match(r.prompt, /\[tool result for c1\]\nfound it/);
  assert.equal(r.images.length, 1);
  assert.match(r.system, /"tool_calls"/);
  assert.match(r.system, /"name":"find"/);
});

test('parseToolReply: tool JSON (also fenced) becomes calls; text stays text', () => {
  const a = parseToolReply('{"tool_calls":[{"name":"find","arguments":{"q":"x"}}]}');
  assert.equal(a.toolCalls.length, 1);
  assert.equal(a.toolCalls[0].name, 'find');
  assert.deepEqual(JSON.parse(a.toolCalls[0].arguments), { q: 'x' });
  assert.ok(a.toolCalls[0].id);
  assert.equal(parseToolReply('```json\n{"tool_calls":[{"name":"a","arguments":{}}]}\n```').toolCalls.length, 1);
  assert.deepEqual(parseToolReply('Hello there').toolCalls, []);
  assert.deepEqual(parseToolReply('{"colour":"red"}').toolCalls, []);
});

test('no service ready: requireAi says how to connect one', async () => {
  process.env.LB_CLAUDE_BIN = path.join(tmp, 'missing-claude');
  process.env.LB_CODEX_BIN = path.join(tmp, 'missing-codex');
  resetCliStatus();
  assert.equal(await aiProvider(), null);
  await assert.rejects(requireAi(), (e) => e.status === 400 && /Claude Code or Codex/.test(e.message));
});

test('Claude Code: signed-in program answers, streams, and gets no tools or user settings', async () => {
  process.env.LB_CLAUDE_BIN = fakeBin('claude', `
if [ "$1" = "auth" ]; then echo '{"loggedIn":true}'; exit 0; fi
cat <<'EOF'
${claudeReply('Hello from Claude')}
EOF`);
  resetCliStatus();
  assert.equal(await aiProvider(), 'claude');
  let streamed = '';
  const r = await cliChat('claude', { messages: [{ role: 'user', content: 'Hi' }], onDelta: (d) => (streamed += d) });
  assert.equal(r.content, 'Hello from Claude');
  assert.equal(streamed, 'Hello from Claude');
  const args = fs.readFileSync(`${process.env.LB_CLAUDE_BIN}.args`, 'utf8').split('\n');
  assert.ok(args.includes('-p'));
  assert.equal(args[args.indexOf('--tools') + 1], '');
  assert.ok(args.includes('--no-session-persistence'));
  assert.ok(args.includes('--strict-mcp-config'));
  // Opus writes by default; Sonnet steps in when Opus is busy or not on the plan.
  assert.equal(args[args.indexOf('--model') + 1], 'opus');
  assert.equal(args[args.indexOf('--fallback-model') + 1], 'sonnet');
  const stdin = JSON.parse(fs.readFileSync(`${process.env.LB_CLAUDE_BIN}.stdin`, 'utf8'));
  assert.equal(stdin.message.content[0].text, 'Hi');
});

test('Claude Code: a tool-call reply is returned as toolCalls, not shown as text', async () => {
  process.env.LB_CLAUDE_BIN = fakeBin('claude', `
cat <<'EOF'
${claudeReply('{"tool_calls":[{"name":"find","arguments":{"q":"x"}}]}')}
EOF`);
  let streamed = '';
  const r = await cliChat('claude', { messages: [{ role: 'user', content: 'Find x' }], tools: [{ type: 'function', function: { name: 'find', parameters: {} } }], onDelta: (d) => (streamed += d) });
  assert.equal(r.toolCalls.length, 1);
  assert.equal(r.content, '');
  assert.equal(streamed, '');
});

test('Claude Code: not signed in gives a clear message', async () => {
  process.env.LB_CLAUDE_BIN = fakeBin('claude', `echo '{"type":"result","subtype":"success","is_error":true,"result":"Not logged in · Please run /login"}'`);
  await assert.rejects(cliChat('claude', { messages: [{ role: 'user', content: 'Hi' }] }), (e) => e.status === 400 && /not signed in/.test(e.message));
});

test('Codex: read-only, no shell, image passed as a file, last message wins', async () => {
  process.env.LB_CODEX_BIN = fakeBin('codex', `
if [ "$1" = "login" ]; then echo 'Logged in using ChatGPT'; exit 0; fi
echo '{"type":"thread.started"}'
echo '{"type":"item.completed","item":{"type":"agent_message","text":"thinking"}}'
echo '{"type":"item.completed","item":{"type":"agent_message","text":"{\\"colour\\":\\"red\\"}"}}'
echo '{"type":"turn.completed","usage":{"input_tokens":10,"output_tokens":2}}'`);
  process.env.LB_CLAUDE_BIN = path.join(tmp, 'missing-claude');
  resetCliStatus();
  assert.equal(await aiProvider(), 'codex');
  const png = 'data:image/png;base64,' + Buffer.from('fake').toString('base64');
  const r = await cliChat('codex', { messages: [{ role: 'user', content: [{ type: 'text', text: 'Colour?' }, { type: 'image_url', image_url: { url: png } }] }], json: true });
  assert.equal(r.content, '{"colour":"red"}');
  const args = fs.readFileSync(`${process.env.LB_CODEX_BIN}.args`, 'utf8').split('\n');
  assert.equal(args[args.indexOf('-s') + 1], 'read-only');
  assert.ok(args.includes('shell_tool'));
  assert.ok(args.includes('web_search="disabled"'));
  assert.match(args[args.indexOf('-i') + 1], /image-0\.png$/);
  assert.match(fs.readFileSync(`${process.env.LB_CODEX_BIN}.stdin`, 'utf8'), /<instructions>[\s\S]*valid JSON only[\s\S]*Colour\?/);
});

test('the program never sees Loopy Studio keys', async () => {
  process.env.OPENROUTER_API_KEY = 'sk-or-v1-should-not-leak';
  process.env.KIE_API_KEY = 'kie-should-not-leak';
  process.env.LB_CLAUDE_BIN = fakeBin('claude', `env > "${tmp}/claude.env"
cat <<'EOF'
${claudeReply('ok')}
EOF`);
  await cliChat('claude', { messages: [{ role: 'user', content: 'Hi' }] });
  const seen = fs.readFileSync(path.join(tmp, 'claude.env'), 'utf8');
  assert.doesNotMatch(seen, /should-not-leak/);
  assert.doesNotMatch(seen, /^LB_/m);
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.KIE_API_KEY;
});

test('LB_AI_PROVIDER=openrouter without a key names the missing key', async () => {
  process.env.LB_AI_PROVIDER = 'openrouter';
  await assert.rejects(requireAi(), (e) => e.status === 400 && /OpenRouter key/.test(e.message));
  delete process.env.LB_AI_PROVIDER;
});
