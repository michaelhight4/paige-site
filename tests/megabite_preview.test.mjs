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
assert.match(html, /class="hero-logo"/);
assert.match(html, /assets\/mega-bite-logo\.png/);
assert.match(css, /\.hero-logo \{/);
assert.match(css, /padding: 152px 0 18px/);
assert.match(css, /min-height: calc\(100svh - var\(--header-h\) - var\(--bar-h\)\)/);
assert.match(html, /Now Booking 2027 Fishing Trips &amp; Red Snapper/);
assert.match(html, /Trips Starting at \$575/);

for (const rate of ['$575', '$675', '$775', '$875', '$975', '$1,175', '$1,275', '$1,375', '$1,100', '$1,400', '$500', '$700']) {
  assert.match(html, new RegExp(rate.replace('$', '\\$')));
}

assert.match(html, /https:\/\/www\.tideschart\.com\/United-States\/Mississippi\/Harrison-County\/Biloxi-\(Cadet-Point\)\//);
assert.match(html, /id="tide-widget"/);
assert.match(html, /data-station="8743735"/);
assert.match(js, /api\.tidesandcurrents\.noaa\.gov\/api\/prod\/datagetter/);
assert.match(js, /Rising toward next High/);
assert.match(js, /Falling toward next Low/);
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
assert.match(html, /Included on Every Trip \(no matter what\)/);
assert.match(html, /How much time do you want to spend on the water\?/);
assert.match(html, /class="trip-tiers"/);
assert.match(html, /4-Hour · Mega Half Day/);
assert.match(html, /6-Hour · Mega Value/);
assert.match(html, /8-Hour · Mega Day/);
assert.match(html, /Book 4-Hour Trip Now/);
assert.match(html, /Book 6-Hour Trip Now/);
assert.match(html, /Book 8-Hour Trip Now/);
assert.match(html, /About the Captains/);
assert.match(html, /captains\/bryan-cuevas\.html/);
assert.match(html, /captains\/kyle-powell\.html/);
assert.match(html, /captains\/haydon-smith\.html/);
assert.match(html, />Read More</);
assert.match(html, /No Fuel Charge/);
assert.match(html, /ice for the fish box on the boat/);
assert.match(html, /What to bring/);
assert.match(html, /id="snapper"/);
assert.match(html, /id="report"/);
assert.match(html, /id="meet"/);
assert.match(html, /id="directions"/);
assert.match(html, /Directions to the Port/);
assert.match(html, /Park under the bridge/);
assert.doesNotMatch(html, /id="fleet">/);
assert.match(html, /Gulf Coast Fishing Information/);
assert.match(html, /How the fishing has been/);
assert.match(html, /very scenic view of the Mississippi Gulf Coast/);
assert.match(html, /king mackerel, cobia, and other pelagic fish/);
assert.doesNotMatch(html, /Types of charter fishing trips/);
assert.doesNotMatch(html, /id="panel-trips"/);
assert.doesNotMatch(html, /id="panel-inshore"/);
assert.match(html, /Black Tip Shark/);
assert.match(html, /Sharks \(Large Coastals and Pelagics\): 37 TL/);
assert.match(html, /Red Drum \(AKA Redfish\): 18 TL to 30 TL/);
assert.match(html, /Biloxi recreational limits/);
assert.match(html, /Reservation policy/);
assert.match(html, /Glass bottles/);
assert.match(html, /Majestic Oaks RV Resort/);
assert.match(html, /Where every current page now lives/);
assert.doesNotMatch(html, /data-tabs="trips"/);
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

function walkPreview(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walkPreview(path, files);
    else files.push(path);
  }
  return files;
}

const previewRoot = decodeURIComponent(new URL('../preview/megabite-k7p4/', import.meta.url).pathname);
const logoPng = readFileSync(new URL('../preview/megabite-k7p4/assets/mega-bite-logo.png', import.meta.url));
assert.equal(logoPng.subarray(0, 8).toString('binary'), '\x89PNG\r\n\x1a\n');
assert.ok(logoPng.length > 200000, 'hero logo should be a high-resolution PNG');

for (const file of walkPreview(previewRoot)) {
  if (!/\.(html|css|js)$/i.test(file)) continue;
  const text = readFileSync(file, 'utf8');
  assert.doesNotMatch(text, /Dustin/i, `${file} must not mention Dustin`);
  assert.doesNotMatch(text, /Ewing/i, `${file} must not mention Ewing`);
  if (file.endsWith('.html')) {
    assert.match(text, /<meta name="robots" content="noindex, nofollow, noarchive">/);
    assert.match(text, /mega-bite-logo\.png/);
  }
}

for (const captainFile of ['bryan-cuevas.html', 'kyle-powell.html', 'haydon-smith.html']) {
  const text = readFileSync(new URL(`../preview/megabite-k7p4/captains/${captainFile}`, import.meta.url), 'utf8');
  assert.match(text, /Back to About the Captains/);
  assert.match(text, /https:\/\/teammegabite\.com\/booking-calendar\//);
}

console.log('megabite_preview ok');
