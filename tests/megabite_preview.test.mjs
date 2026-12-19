import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url);
const html = readFileSync(new URL('../preview/megabite-k7p4/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../preview/megabite-k7p4/styles.css', import.meta.url), 'utf8');
const js = readFileSync(new URL('../preview/megabite-k7p4/app.js', import.meta.url), 'utf8');
const bundle = `${html}\n${css}\n${js}`;

assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive">/);
assert.match(html, /tel:12288614627/);
assert.match(html, /228-861-4627/);
assert.match(html, /https:\/\/teammegabite\.com\/booking-calendar\//);
assert.match(html, /captain@teammegabite\.com/);
assert.match(html, /© 2009 - 2026 MEGA-BITE FISHING CHARTERS, LLC\./);
assert.match(html, /Biloxi Fishing Charters — Inshore, Offshore &amp; Red Snapper Fishing/);
assert.match(html, /Now Booking 2027 Fishing Trips &amp; Red Snapper/);
assert.match(html, /Trips Starting at \$575/);

for (const rate of ['$575', '$675', '$775', '$875', '$975', '$1,175', '$1,275', '$1,375', '$1,100', '$1,400', '$500', '$700']) {
  assert.match(html, new RegExp(rate.replace('$', '\\$')));
}

assert.match(html, /https:\/\/square\.link\/u\/ABTzquXA/);
assert.match(html, /https:\/\/checkout\.square\.site\/merchant\/DKFGG9B9XM82E\/checkout\/IWOAXQY6KXNBBJSXB7FFVT66/);
assert.match(html, /https:\/\/square\.link\/u\/4ntBB4u8/);
assert.match(html, /Most Popular · Best Value/);
assert.match(html, /1–4 Guests/);
assert.match(html, /data-guests="5"/);
assert.match(html, /data-guests="6"/);

assert.match(html, /Captain Bryan K\. Cuevas/);
assert.match(html, /Captain Kyle Powell/);
assert.match(html, /Captain Haydon Smith/);
assert.doesNotMatch(bundle, /Dustin/i);
assert.doesNotMatch(bundle, /Ewing/i);
assert.doesNotMatch(bundle, /img_2999_157302510321069303809223/);
assert.doesNotMatch(bundle, /Guiding with Mega-Bite since May 2021/);
assert.match(css, /\.captain-grid \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/s);
assert.doesNotMatch(css, /\.captain-grid \{\s*grid-template-columns: repeat\(4,/s);
assert.doesNotMatch(css, /\.captain-grid \{\s*grid-template-columns: repeat\(2,/s);

assert.doesNotMatch(bundle, /paigegames\.net/i);
assert.doesNotMatch(bundle, /Paige Industries/i);
assert.doesNotMatch(bundle, /Water Works/i);
assert.doesNotMatch(bundle, /\b\d{1,2}:\d{2}\s*(am|pm)\b/i);
assert.doesNotMatch(bundle, /open daily|hours of operation|monday\s*[-–]\s*sunday/i);
assert.doesNotMatch(bundle, /\b\d\.\d\s*stars?\b/i);
assert.doesNotMatch(bundle, /★★★★/);

const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
assert.doesNotMatch(sitemap, /megabite-k7p4/);

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'preview' || entry.name === 'tests') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else if (/\.(html|xml|txt|js)$/i.test(entry.name)) files.push(path);
  }
  return files;
}

const repoRoot = decodeURIComponent(new URL(root).pathname);
for (const file of walk(repoRoot)) {
  const text = readFileSync(file, 'utf8');
  assert.doesNotMatch(text, /preview\/megabite-k7p4/, `${file} must not link to the unlisted mockup`);
}

console.log('megabite_preview ok');
