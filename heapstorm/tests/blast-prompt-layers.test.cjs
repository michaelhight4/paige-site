// Run: node --test heapstorm/tests/blast-prompt-layers.test.cjs
// The fixed .app.game container creates a stacking context. Raising only a child
// prompt cannot place it above the body-level Blast Mode card launcher.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'blast-mode.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ selector: m[1].trim(), body: m[2] }));

test('Blast Mode decision prompts lift their containing game layer', () => {
  const lift = rules.find(r => r.selector.startsWith('html.hsb-blast .app.game:has(') && /z-index:\s*\d+/.test(r.body));
  assert.ok(lift, 'game container must be lifted while a decision is open');
  const z = Number(lift.body.match(/z-index:\s*(\d+)/)[1]);
  const launcher = rules.find(r => r.selector === '.hsb-launcher');
  assert.ok(z > Number(launcher.body.match(/z-index:\s*(\d+)/)[1]));
  for (const prompt of ['.modal', '.roulette-pop', '.swap-pick-prompt', '.ho-choose', '.endpanel']) {
    assert.ok(lift.selector.includes(prompt), prompt + ' must be above the launcher');
  }
});

test('launcher yields to blocking decisions but remains available for duel responses', () => {
  const hide = rules.find(r => r.selector.includes(':is(.hsb-launcher') && /visibility:\s*hidden/.test(r.body));
  assert.ok(hide);
  assert.match(hide.body, /pointer-events:\s*none/);
  assert.ok(hide.selector.includes('.roulette-pop:not(.roulette-duel-pop)'));
  assert.ok(hide.selector.includes('.hsb-duel'));
  const js = fs.readFileSync(path.join(root, 'blast-mode.js'), 'utf8');
  assert.match(js, /function press\(button, chargeMs\) \{\s*if \(blockingPromptOpen\(\)\) return;/);
});
