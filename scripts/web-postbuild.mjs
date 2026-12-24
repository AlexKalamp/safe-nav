// Cloudflare never uploads folders named node_modules, but Expo exports package assets such as the
// icon fonts to dist/assets/node_modules/. This moves them to dist/assets/packages/ and updates
// the links in the JavaScript, so the site shows its icons.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const from = path.join(dist, 'assets', 'node_modules');
if (!fs.existsSync(from)) process.exit(0);
fs.renameSync(from, path.join(dist, 'assets', 'packages'));

const scripts = path.join(dist, '_expo', 'static', 'js', 'web');
let changed = 0;
for (const name of fs.readdirSync(scripts).filter((n) => n.endsWith('.js'))) {
  const file = path.join(scripts, name);
  const text = fs.readFileSync(file, 'utf8');
  const updated = text.replaceAll('/assets/node_modules/', '/assets/packages/');
  if (updated !== text) {
    fs.writeFileSync(file, updated);
    changed += 1;
  }
}
if (changed === 0) throw new Error('No links to dist/assets/node_modules/ found; check the web export.');
console.log('Moved package assets to assets/packages/');
