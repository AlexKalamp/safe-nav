// Cloudflare never uploads folders named node_modules, but Expo exports package assets such as the
// icon fonts to dist/assets/node_modules/. This moves them to dist/assets/packages/ and updates
// the links in the JavaScript, so the site shows its icons. Scoped folders such as @expo become
// scope-expo, because Cloudflare redirects "@" to "%40" and back in a loop.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.argv[2] ?? 'dist');
const from = path.join(dist, 'assets', 'node_modules');
if (!fs.existsSync(from)) process.exit(0);
const to = path.join(dist, 'assets', 'packages');
fs.renameSync(from, to);
for (const name of fs.readdirSync(to).filter((n) => n.startsWith('@'))) {
  fs.renameSync(path.join(to, name), path.join(to, `scope-${name.slice(1)}`));
}

const scripts = path.join(dist, '_expo', 'static', 'js', 'web');
let changed = 0;
for (const name of fs.readdirSync(scripts).filter((n) => n.endsWith('.js'))) {
  const file = path.join(scripts, name);
  const text = fs.readFileSync(file, 'utf8');
  const updated = text
    .replaceAll('/assets/node_modules/@', '/assets/packages/scope-')
    .replaceAll('/assets/node_modules/', '/assets/packages/');
  if (updated !== text) {
    fs.writeFileSync(file, updated);
    changed += 1;
  }
}
if (changed === 0) throw new Error('No links to dist/assets/node_modules/ found; check the web export.');
console.log('Moved package assets to assets/packages/');
