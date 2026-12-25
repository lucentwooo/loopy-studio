// Finds headless Chrome/Chromium: LB_CHROME, then the usual macOS and Linux install paths.
import fs from 'node:fs';
import { env } from './env.js';

const CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
];

export function chromePath() {
  const custom = env('LB_CHROME');
  if (custom) return fs.existsSync(custom) ? custom : null;
  return CANDIDATES.find((p) => fs.existsSync(p)) || null;
}

/** Path to Chrome, or a readable error telling the user how to fix it. */
export function requireChrome() {
  const p = chromePath();
  if (!p) throw new Error('This needs Google Chrome (or Chromium) for screenshots. Install it, or set LB_CHROME in .env.local to its full path.');
  return p;
}
