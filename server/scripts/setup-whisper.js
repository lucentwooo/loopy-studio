// Downloads the Whisper speech model (ggml-small.en, about 466 MB) to where Loopy Studio looks for it:
// LB_WHISPER_MODEL if set, else <data dir>/models/ggml-small.en.bin. Uses curl, resumes partial downloads.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { WHISPER_MODEL, WHISPER_MODEL_URL } from '../lib/video-whisper.js';

const model = WHISPER_MODEL();
if (fs.existsSync(model) && fs.statSync(model).size > 100 * 1024 * 1024) {
  console.log(`Whisper model already at ${model}`);
  process.exit(0);
}
fs.mkdirSync(path.dirname(model), { recursive: true });
const part = `${model}.part`;
console.log(`Downloading ${WHISPER_MODEL_URL}\n  to ${model}`);
const r = spawnSync('curl', ['-L', '--fail', '-C', '-', '-o', part, WHISPER_MODEL_URL], { stdio: 'inherit' });
if (r.error) { console.error(`curl is needed to download the model: ${r.error.message}`); process.exit(1); }
if (r.status !== 0) { console.error('Download failed. Run npm run setup:whisper again to resume.'); process.exit(r.status || 1); }
fs.renameSync(part, model);
console.log('Whisper model ready. whisper-cli itself comes from: brew install whisper-cpp');
