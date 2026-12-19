import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSim } from '../wash/game/asteroidSim.js';
import config from '../wash/game/asteroidConfig.json' with { type: 'json' };

const index = readFileSync(new URL('../wash/index.html', import.meta.url), 'utf8');
const book = readFileSync(new URL('../wash/book.html', import.meta.url), 'utf8');
const terms = readFileSync(new URL('../wash/terms.html', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../wash/admin/index.html', import.meta.url), 'utf8');
const setup = readFileSync(new URL('../supabase/functions/pw-setup-intent/index.ts', import.meta.url), 'utf8');
const store = readFileSync(new URL('../wash/store.js', import.meta.url), 'utf8');
const adminJs = readFileSync(new URL('../wash/admin/admin-wash.js', import.meta.url), 'utf8');
const simSrc = readFileSync(new URL('../wash/game/asteroidSim.js', import.meta.url), 'utf8');

for (const html of [index, book, terms, admin]) {
  assert.doesNotMatch(html, /Paige Industries/);
  assert.doesNotMatch(html, /paigegames\.net/);
  assert.doesNotMatch(html, /href="\/#home"/);
  assert.doesNotMatch(html, /href="\/#games"/);
  assert.doesNotMatch(html, />Games</);
  assert.match(html, /Water Works/);
}
assert.match(index, /Our service is out of this world/);
assert.match(index, /No mystery packages, no padded crew rates/);
assert.match(index, /Services Starting At: \$125 – \$250/);
assert.match(index, /Starting range per service/);
assert.match(index, /As Low As \$500/);
assert.match(index, /\$847/);
assert.match(index, /Compared to Our Competitor/);
assert.doesNotMatch(index, /1,500 sq ft Home Wash \/ Cleaning/);
assert.match(index, /href="\/wash\/book.html"/);
assert.doesNotMatch(index, /id="book-form"/);
assert.match(book, /id="book-form"/);
assert.match(book, /228-383-7645/);
assert.match(book, /Waterworksgulfcoast@gmail.com/);
assert.match(terms, /\/wash\/book.html/);
assert.match(index, /Orbitron/);
assert.match(index, /Rajdhani/);
assert.match(index, /card_5_pricing_comparison\.png/);
assert.match(setup, /automatic_payment_methods\[enabled\]/);
assert.doesNotMatch(setup, /payment_method_types/);
assert.match(store, /createLiveApi/);
assert.match(adminJs, /createLiveApi/);
assert.doesNotMatch(adminJs, /return demo\.chargeOnsite/);
assert.doesNotMatch(simSrc, /\bdocument\b|getContext|querySelector|requestAnimationFrame/);

const sim = createSim(config, 7);
let snap = sim.snapshot();
for (let i = 0; i < 90; i++) snap = sim.step(config.fixedDt, { fire: true, aimAngle: 0 });
assert.ok(snap.score >= 0);
assert.equal(typeof snap.turret.angle, 'number');
console.log('pw_wash_pages ok');
