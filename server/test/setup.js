// Loaded before every test file (npm test): keep tests off the real Claude Code and Codex on this computer,
// so they never use the developer's AI plan and behave the same on every machine.
import path from 'node:path';
import os from 'node:os';
process.env.LB_CLAUDE_BIN ||= path.join(os.tmpdir(), 'loopy-test-no-claude');
process.env.LB_CODEX_BIN ||= path.join(os.tmpdir(), 'loopy-test-no-codex');
