// Kilumen V2 Storage screen (PC): team on the left, a 6 x 5 box in the middle, the chosen creature on the right. Replaces the V1 phone list.
// Keys: arrows move between the team, the box and the bar above it; left / right past the box's edge turns the box; Q / E (LB / RB) turns it from anywhere.
import { iconRel, ELEMENT_LABEL, SPECIES } from './data.js?v=v0.2.115-alpha';
import { displayName, maxHp } from '../systems/creature.js?v=v0.2.115-alpha';
import { partyMax } from '../systems/party.js?v=v0.2.115-alpha';
import { storedView, storedElements, swapWithTeam, moveToBox, sortBox, release } from '../systems/storage_ops.js?v=v0.2.115-alpha';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLS = 6, BAR = 3; // bar items: previous box, filter, next box
const ELS = [...new Set(SPECIES.flatMap((s) => s.el))], KIND = new Map(SPECIES.map((s, i) => [s.id, i]));
const WHY = { last_one: 'Keep at least one creature able to battle.', team_full: 'Your team is full.', box_full: 'That box is full.', bag_full: 'No room in your pack for its held item.', locked: 'This one is staying with you.' };

export function storageScreen(ui, scene, sys, T) {
  let box = 0, el = null;
  const team = () => sys.party.list, cap = sys.archive.cfg.archiveBoxSize, nBox = () => sys.archive.boxCount(sys.company?.idLevel || 1);
  const stored = () => storedView(sys.archive, box, el), slots = () => (el ? Math.max(cap, Math.ceil(stored().length / COLS) * COLS) : cap);
  const nT = () => partyMax(), g0 = () => nT() + BAR; // index ranges: team 0.., bar nT.., box g0..
  const at = (i) => (i < nT() ? (team()[i] ? { c: team()[i], team: i } : null) : i >= g0() ? stored()[i - g0()] || null : null);
  const img = (c, px) => { const r = iconRel(c.species); return r ? `<img class="st-ico" src="art/characters/pixel/${r}" alt="" draggable="false" style="--px:${px}px">` : `<span class="st-ico none" style="--px:${px}px">${esc(displayName(c).slice(0, 2))}</span>`; };
  const boxName = () => (el ? `${ELEMENT_LABEL(el)}, all boxes` : `${T('storage.box', 'Box {n}').replace('{n}', box + 1)}`);
  const turn = (d) => { if (el) { el = null; } else box = (box + d + nBox()) % nBox(); ui.scene.audio?.sfx('cursor'); ui.rerender(); };
  const done = (r, note) => { if (r.ok) { scene._dirty = true; if (note) ui.note(note, 2200); } else if (WHY[r.reason]) ui.note(WHY[r.reason], 2200); ui.rerender(); };

  const scr = { scr: 'qolc_storage', pat: 'checker', title: T('storage.title', 'Storage'), glyph: 'archive', sel: 0, cols: 1, count: () => g0() + slots(),
    chips: () => `<span class="ui-chip dark">Team ${team().length}/${nT()}</span><span class="ui-chip">Stored ${sys.archive.size}</span>`,
    render: () => {
      const L = team(), S = stored(), n = nT();
      return `<div class="ui-body st-body">
        <div class="ui-panel ui-pad st-team" data-scr="team" data-pat="dots">${Array.from({ length: n }, (_, i) => `<div class="st-mate${L[i] ? '' : ' empty'}" data-i="${i}">${L[i] ? `${img(L[i], 48)}<span class="who"><span class="nm">${esc(displayName(L[i]))}</span><span class="lv">Lv.${L[i].level}</span></span>` : '<span class="soft">Empty</span>'}</div>`).join('')}</div>
        <div class="ui-col st-mid"><div class="st-bar"><div class="ui-tab" data-i="${n}" aria-label="Previous box">◀</div><div class="ui-tab st-name" data-i="${n + 1}"><b>${esc(boxName())}</b><span class="soft">${el ? `${S.length} found` : `${S.length}/${cap}`} · Filter</span></div><div class="ui-tab" data-i="${n + 2}" aria-label="Next box">▶</div></div>
          <div class="ui-panel ui-pad ui-grow ui-scroll" data-scr="archive" data-pat="checker"><div class="st-grid">${Array.from({ length: slots() }, (_, k) => `<div class="st-slot${S[k] ? '' : ' empty'}" data-i="${g0() + k}">${S[k] ? `${img(S[k].c, 64)}<span class="n">${S[k].c.level}</span>` : ''}</div>`).join('')}</div></div></div>
        <div class="plate ui-pad ui-scroll st-side" id="stinfo"></div></div>`;
    },
    after: () => { scr.sel = Math.min(scr.sel, scr.count() - 1); scr.onSel(scr.sel); },
    onSel: (i) => {
      const box$ = ui.stage.querySelector('#stinfo'), e = at(i); if (!box$) return;
      box$.innerHTML = e ? ui.creatureDetail?.(e.c) ?? `<b>${esc(displayName(e.c))}</b> Lv.${e.c.level} · ${e.c.hp}/${maxHp(e.c)}`
        : i >= nT() && i < g0() ? `<b>${esc(boxName())}</b><p class="soft">${i === nT() + 1 ? 'Show one element from every box, or sort this box.' : 'Turn to another box.'}</p>`
          : `<p class="soft">${i < nT() ? 'Room for one more on your team.' : 'An empty place.'}</p>`;
    },
    hint: () => ui.hintText([['▲▼◀▶', 'Pick'], ['A', 'Choose'], ['PAGE', 'Box'], ['B', T('back', 'Back')]]),
    onPage: turn,
    handle: ({ dir, a, b }) => {
      if (a) { ui._activate(); return; } if (b) { ui.back(); return; } if (!dir) return;
      const n = nT(), i = scr.sel, g = g0(), S = slots(); let to = i;
      if (i < n) { if (dir === 'up') to = Math.max(0, i - 1); else if (dir === 'down') to = Math.min(n - 1, i + 1); else if (dir === 'right') to = g + Math.min(i, Math.ceil(S / COLS) - 1) * COLS; }
      else if (i < g) { if (dir === 'left') to = i === n ? 0 : i - 1; else if (dir === 'right') to = Math.min(g - 1, i + 1); else if (dir === 'down') to = g + [0, 2, COLS - 1][i - n]; }
      else { const k = i - g, c = k % COLS, r = (k - c) / COLS;
        if (dir === 'up') to = r ? i - COLS : n + (c === 0 ? 0 : c === COLS - 1 ? 2 : 1); else if (dir === 'down') to = k + COLS < S ? i + COLS : i;
        else if (dir === 'left') to = c ? i - 1 : Math.min(r, n - 1); else if (c < COLS - 1) to = i + 1; else { scr.sel = i - (COLS - 1); turn(1); return; } }
      ui._select(to);
    },
    onA: async (i) => {
      if (i === nT()) return turn(-1); if (i === nT() + 2) return turn(1); if (i === nT() + 1) return filter();
      const e = at(i); if (!e) return; const c = e.c, name = displayName(c), inTeam = e.team != null;
      const opts = inTeam ? [['off', T('storage.drop_off', 'Drop off')]] : [...(team().length < nT() ? [['on', T('storage.pick_up', 'Pick up')]] : []), ['swap', 'Trade places with a teammate'], ['move', 'Move to another box']];
      opts.push(['free', 'Let it go'], ['back', T('back', 'Back')]);
      const act = opts[await ui.ask('archive', [`${name} · Lv.${c.level}`], opts.map((o) => o[1]), { pat: 'checker' })]?.[0];
      if (act === 'off') { const r = sys.party.depositAt(i, sys.company?.idLevel || 1); done(r, r.ok && `${name} went to box ${r.box + 1}.`); }
      else if (act === 'on') done(sys.party.withdraw(e.box, e.slot), `${name} joined your team.`);
      else if (act === 'swap') { const L = team(), k = await ui.ask('archive', [`${name} trades places with:`], [...L.map((m) => `${displayName(m)} · Lv.${m.level}`), T('back', 'Back')], { pat: 'checker' }); if (L[k]) { const out = displayName(L[k]); done(swapWithTeam(sys, k, e.box, e.slot), `${name} is on your team. ${out} is in box ${e.box + 1}.`); } }
      else if (act === 'move') { const to = Array.from({ length: nBox() }, (_, b) => b).filter((b) => b !== e.box), k = await ui.ask('archive', [`Move ${name} to:`], [...to.map((b) => `Box ${b + 1} · ${sys.archive.box(b).length}/${cap}`), T('back', 'Back')], { pat: 'checker' }); if (to[k] != null) done(moveToBox(sys, e.box, e.slot, to[k]), `${name} went to box ${to[k] + 1}.`); }
      else if (act === 'free') {
        const k = await ui.ask('archive', [`Let ${name} (Lv.${c.level}) go?`, `It will not come back.${c.held ? ' Its held item returns to your pack.' : ''}`], ['Keep it', 'Let it go'], { pat: 'checker' }); // the safe answer is first
        if (k === 1) done(release(sys, inTeam ? { team: i } : e), `${name} is free. Good luck out there.`);
      }
    } };
  const filter = async () => {
    const els = storedElements(sys.archive, ELS), rows = [...(el ? [['none', 'Show one box']] : []), ...els.map((x) => ['el', `${ELEMENT_LABEL(x)} · ${storedView(sys.archive, 0, x).length}`, x]), ...(el ? [] : [['level', 'Sort this box by level'], ['kind', 'Sort this box by Kilindex number']]), ['back', T('back', 'Back')]];
    const r = rows[await ui.ask('archive', ['Which creatures?'], rows.map((x) => x[1]), { pat: 'checker' })]; if (!r || r[0] === 'back') return;
    if (r[0] === 'el') el = r[2]; else if (r[0] === 'none') el = null; else { sortBox(sys.archive, box, r[0], (s) => KIND.get(s) ?? 999); scene._dirty = true; }
    ui.rerender();
  };
  return scr;
}
