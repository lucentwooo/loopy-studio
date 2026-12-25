// What drawing words onto a video needs: a bold font and python3 with Pillow (the ffmpeg builds people have often lack drawtext).
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const FONTS = [
  '/System/Library/Fonts/Supplemental/Arial Black.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  '/System/Library/Fonts/Helvetica.ttc',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/dejavu-sans-fonts/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
];
export const titleFont = () => FONTS.find((f) => fs.existsSync(f)) || null;

// The variable lets newer Pythons (Homebrew's, for one) accept the install; older pips ignore it.
export const PILLOW_FIX = process.platform === 'darwin'
  ? 'PIP_BREAK_SYSTEM_PACKAGES=1 python3 -m pip install --user pillow'
  : 'sudo apt install python3-pil fonts-dejavu-core';

const hasPillow = () => new Promise((resolve) => {
  const p = spawn('python3', ['-c', 'from PIL import ImageFont'], { stdio: 'ignore', timeout: 10000 });
  p.on('error', () => resolve(false));
  p.on('close', (code) => resolve(code === 0));
});

/** Throws, with the fix, when words cannot be drawn on this machine. Call it before the first paid step. */
export async function needVideoText() {
  if (!(await hasPillow())) throw new Error(`Putting words on a video needs python3 with Pillow. Install it with: ${PILLOW_FIX}. Then try again.`);
  if (!titleFont()) throw new Error('Putting words on a video needs a bold font. Install the DejaVu or Liberation fonts, then try again.');
}
