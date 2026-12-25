// Runs before start, dev and test: says plainly when Node is too old, instead of failing on a missing built-in.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error('Loopy Studio needs Node.js 22.13 or newer. You have ' + process.versions.node + '. Get the current version at https://nodejs.org');
  process.exit(1);
}
