// Kilumen V2: text entry inside the game (names). The browser's own prompt() box dropped out of full screen and could not be used with a gamepad.
// ui.askText(scr, question, value, max) -> the text ('' = cleared) or null when cancelled. Type on the keyboard, or pick letters with the arrows, mouse or pad.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const COLS = 10, LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', "'", '-', '.', ' '], END = [['case', 'abc'], ['del', 'Delete'], ['no', 'Cancel'], ['ok', 'Done']];

export function askText(ui, scr, question, value = '', max = 12) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div'); let sel = 0, low = false, n = LETTERS.length;
    wrap.className = 'ui-modal ne'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', question);
    wrap.innerHTML = `<div class="ui-panel ui-pad" data-scr="${scr}" data-pat="dots"><div class="plate ui-pad"><label>${esc(question)}<span class="ne-line"><input type="text" maxlength="${max}" autocomplete="off" spellcheck="false"><span class="ne-n"></span></span></label></div>
      <div class="ne-keys">${LETTERS.map((c, i) => `<div class="ne-k" data-m="${i}">${c === ' ' ? 'Space' : c}</div>`).join('')}</div><div class="ne-end">${END.map(([, l], i) => `<div class="ne-k" data-m="${n + i}">${l}</div>`).join('')}</div></div>`;
    ui.root.appendChild(wrap);
    const inp = wrap.querySelector('input'), cnt = wrap.querySelector('.ne-n'), keys = [...wrap.querySelectorAll('.ne-k')];
    const draw = () => { cnt.textContent = `${inp.value.length}/${max}`; keys.forEach((k, i) => { k.classList.toggle('sel', i === sel); if (i < 26) k.textContent = low ? LETTERS[i].toLowerCase() : LETTERS[i]; }); keys[n].textContent = low ? 'ABC' : 'abc'; };
    const done = (v) => { wrap.remove(); ui.modal = null; ui._eatB = true; resolve(v); }; // _eatB: the Esc that cancels must not also close the screen under it
    const press = (i) => {
      sel = i; const e = END[i - n]?.[0];
      if (e === 'ok') return done(inp.value.trim()); if (e === 'no') return done(null);
      if (e === 'case') low = !low; else { let [a, b] = [inp.selectionStart ?? inp.value.length, inp.selectionEnd ?? inp.value.length];
        if (e === 'del') { if (a === b) a = Math.max(0, a - 1); inp.setRangeText('', a, b, 'end'); } else if (inp.value.length - (b - a) < max) { inp.setRangeText(low ? LETTERS[i].toLowerCase() : LETTERS[i], a, b, 'end'); if (inp.value.length === 1 && i < 26) low = true; } }
      ui.scene.audio?.sfx('cursor'); inp.focus(); draw();
    };
    // typing stays in the box: no walking, no menu keys (M), no confirm key (F)
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.isComposing) return; if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); done(inp.value.trim()); } else if (e.code === 'Escape') { e.preventDefault(); done(null); } });
    inp.addEventListener('input', draw); wrap.addEventListener('mousedown', (e) => { if (e.target !== inp) e.preventDefault(); }); // a click on a letter keeps the cursor in the box
    ui.modal = { back: () => done(null), pick: press,
      handle: ({ dir, a, b }) => {
        if (dir) { const end = sel >= n, c = end ? sel - n : sel % COLS;
          if (dir === 'left') sel = end ? n + (c + 3) % 4 : sel - c + (c + COLS - 1) % COLS; else if (dir === 'right') sel = end ? n + (c + 1) % 4 : sel - c + (c + 1) % COLS;
          else if (dir === 'down') sel = end ? Math.min(COLS - 1, Math.round(c * 3)) : sel + COLS < n ? sel + COLS : n + Math.min(3, Math.floor(c / 2.5)); else sel = end ? n - COLS + Math.round(c * 3) : sel >= COLS ? sel - COLS : n + Math.min(3, Math.floor(c / 2.5));
          draw(); }
        if (a) press(sel); else if (b) done(null);
      } };
    inp.value = value; inp.focus(); inp.select(); draw();
  });
}
