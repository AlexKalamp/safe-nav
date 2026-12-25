// Lists news reports that may belong in server/src/incidents.json, for a person to read and check.
// It adds nothing by itself. Usage: node scripts/collect-incidents.mjs [since, YYYY-MM-DD]
import fs from 'node:fs';

const database = JSON.parse(fs.readFileSync(new URL('../server/src/incidents.json', import.meta.url), 'utf8'));
const since = process.argv[2] ?? database.updated;
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error('Give the date as YYYY-MM-DD');

const SITES = ['lawandorder.gr', 'www.thestival.gr', 'www.pronews.gr', 'www.ieidiseis.gr', 'pelop.gr', 'kavalapost.gr'];
const TERMS = ['ληστεία', 'λήστεψαν', 'άρπαξε', 'αλυσίδα λαιμού', 'ξυλοδαρμός', 'μαχαίρωμα'];
const AGENT = 'SafeNav-incidents/1.0';
const known = new Set(database.incidents.map((i) => i.report));

const plain = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const CRIME = /ληστ[εηρ]|ξυλοδαρ|ξυλοκοπ|μαχαιρ|αρπα[ξγ]|αλυσιδ|επιτεθηκ/;
const PLACE = /(^|\s)(οδο|οδος|οδου|οδων|συμβολη|διασταυρωση|πλατεια|πλατειας|λεωφορο|λεωφορου|παρκο|σταση|σταθμο|σταθμου|υψος)(?=[\s,.])/;

const get = (url) => fetch(url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(20_000) });

/** Sites that turn away Claude, or bar automated searching, are left alone. */
async function allowed(site) {
  const response = await get(`https://${site}/robots.txt`);
  if (!response.ok) return response.status === 404;
  const groups = (await response.text()).replace(/\r/g, '').split(/(?=^user-agent:)/gim);
  if (groups.some((g) => /^user-agent:\s*(claude|anthropic)/i.test(g))) return false;
  const everyone = groups.filter((g) => /^user-agent:\s*\*/i.test(g)).join('\n');
  return !/^disallow:\s*(\/\s*$|\S*([?&*]s=|search|wp-json))/im.test(everyone);
}

async function collect(site) {
  if (!(await allowed(site))) return { site, note: 'its rules do not allow this; skipped', reports: [] };
  const found = new Map();
  for (const term of TERMS) {
    const query = new URLSearchParams({ search: term, per_page: '100', after: `${since}T00:00:00`, _fields: 'date,link,title,content' });
    const response = await get(`https://${site}/wp-json/wp/v2/posts?${query}`);
    if (!response.ok) return { site, note: `HTTP ${response.status}`, reports: [...found.values()] };
    for (const post of await response.json()) {
      const title = plain(post.title.rendered);
      const text = plain(post.content.rendered);
      if (known.has(post.link) || !CRIME.test(fold(title))) continue;
      const places = text.split(/(?<=[.;!])\s+/).filter((s) => PLACE.test(fold(s))).slice(0, 3);
      found.set(post.link, { date: post.date.slice(0, 10), title, link: post.link, places });
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  return { site, note: '', reports: [...found.values()] };
}

const results = await Promise.all(SITES.map((site) => collect(site).catch((error) => ({ site, note: String(error.message), reports: [] }))));
for (const { site, note, reports } of results) {
  console.log(`\n# ${site}: ${reports.length} reports since ${since}${note && ` (${note})`}`);
  for (const r of reports.sort((a, b) => a.date.localeCompare(b.date))) {
    console.log(`\n${r.date} ${r.title}\n${r.link}`);
    for (const place of r.places) console.log(`  > ${place.slice(0, 260)}`);
  }
}
