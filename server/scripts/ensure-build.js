// Runs before start: builds the web app the first time, so `npm install && npm start` is all a new user needs.
// After pulling changes, run `npm run build` again.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
if (!fs.existsSync(path.join(root, 'dist/index.html'))) {
  console.log('Building the app. This happens once and takes a few seconds.');
  execSync('npm run build', { cwd: root, stdio: 'inherit' });
}
