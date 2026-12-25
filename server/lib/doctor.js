// Startup check of the machine tools Loopy Studio shells out to. Each missing tool disables some features, never the app.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { config } from './env.js';
import { WHISPER_MODEL, whisperModelFix } from './video-whisper.js';
import { chromePath } from './chrome.js';
import { PILLOW_FIX } from './video-text.js';

const runs = (bin, args) => !spawnSync(bin, args, { stdio: 'ignore', timeout: 10000 }).error;

/** Chat services: one of Claude Code, Codex (ChatGPT) or an OpenRouter key is needed for chat, planning and copy. */
export async function aiCheck() {
  const { aiProvider } = await import('./llm.js');
  const p = await aiProvider();
  return p ? null : { need: 'an AI service for chat, planning and copy', fix: 'sign in to Claude Code (`claude`) or Codex (`codex login`), or add an OpenRouter key in Settings > General' };
}

export function machineCheck() {
  const out = [];
  const add = (ok, need, fix) => { if (!ok) out.push({ need, fix }); };
  add(runs('ffmpeg', ['-version']) && runs('ffprobe', ['-version']), 'ffmpeg + ffprobe (uploads, video edits, captions, page images)', 'brew install ffmpeg');
  add(runs('whisper-cli', ['--help']), 'whisper-cli (transcripts, captions, silence cuts by words)', 'brew install whisper-cpp');
  add(fs.existsSync(WHISPER_MODEL()), `Whisper model at ${WHISPER_MODEL()}`, whisperModelFix());
  add(spawnSync('python3', ['-c', 'import PIL'], { stdio: 'ignore', timeout: 10000 }).status === 0, 'python3 with Pillow (video ads, burned-in captions)', PILLOW_FIX);
  add(!!chromePath(), 'Google Chrome (page cloning, CRO review)', 'install Google Chrome, or set LB_CHROME');
  add(runs('yt-dlp', ['--version']), 'yt-dlp (optional: Director reference videos from TikTok/YouTube links)', 'brew install yt-dlp');

  add(!!(config.kieKey() || config.revanaKey()), 'REVANA_API_KEY or KIE_API_KEY (images, video, voice)', 'add one in Settings > General or .env.local');
  return out;
}
