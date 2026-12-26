// Saved games: the one the game keeps by itself (SAVE in ui.js), and three slots the player fills. A slot is never written or erased by the game itself.
const SLOTS = [1, 2, 3],
  slotKey = n => `${SAVE}-slot-${n}`,
  SAVEUI = { sure: null, note: '' };
const anySlot = () => SLOTS.some(n => loadSave(slotKey(n)));
// What would go into a slot: the game being played, or on the title page the one kept by itself
const nowPlaying = () => (SETUI.from === 'start' ? loadSave() : SETUI.from ? null : G);
function whyNoSave() {
  if (SETUI.from === 'end') return 'This game is over.';
  if (SETUI.from) return loadSave() ? '' : 'There is no game to save yet.';
  if (UI.intro) return 'Nothing is saved until day 1 begins.';
  if (F.range) return 'There is nothing to save on the firing range.';
  if (G.over) return 'This game is over.';
  if (UI.field && F.hot()) return 'You cannot save while they are shooting at you.';
  if (raidOn()) return 'You cannot save while your home is under attack.';
  return '';
}
function saveSlot(n) {
  if (whyNoSave()) return false;
  try {
    localStorage.setItem(slotKey(n), JSON.stringify({ ...((!SETUI.from && KINV.real) || nowPlaying()), savedAt: Date.now() }));
    return true;
  } catch (e) {
    return false;
  }
}
function loadSlot(key) {
  const s = loadSave(key);
  if (!s) return false;
  delete s.savedAt;
  if (F.range) leaveField(' '); // gives back the game that was put aside
  if (UI.intro) closeIntro();
  if (UI.field) leaveField(' '); // from a fight too: that game is being left
  useSave(s);
  resetUI();
  hideTitle();
  $('toast').textContent = '';
  setSpeed(0);
  save();
  drawLeft(true);
  toast(`Day ${day(s.t)}, ${clock(s.t)}. Time is paused.`);
  return true;
}
const sameGame = (a, b) => a.seed === b.seed && a.t === b.t,
  // the game that would be lost by loading another
  atStake = s => {
    const g = SETUI.from === 'end' || UI.intro || F.range ? null : SETUI.from ? loadSave() : G;
    if (!g || g.over || sameGame(g, s)) return null;
    return SLOTS.some(n => (n = loadSave(slotKey(n))) && sameGame(n, g)) ? null : g;
  };
function saveWords(s) {
  const six = s.people.filter(p => core(p) && p.st === 'ok').length,
    at = s.savedAt && new Date(s.savedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return `<b>Day ${day(s.t)}, ${clock(s.t)}</b><span class="dim small">${six === 6 ? 'All six are' : six === 1 ? 'One of the six is' : six + ' of the six are'} with you${at ? `. Saved ${esc(at)}` : ''}</span>`;
}
function openSaves() {
  pageFrom();
  SAVEUI.sure = null;
  SAVEUI.note = '';
  drawSaves();
}
function drawSaves() {
  const why = whyNoSave(),
    auto = loadSave(),
    sure = SAVEUI.sure,
    ask = (what, words, yes) =>
      sure === what
        ? `<p class="small k-warn">${words}</p><div class="row"><button class="on" data-yes="${what}">${yes}</button><button data-no>Cancel</button></div>`
        : '',
    lose = s => {
      const g = atStake(s);
      return g ? `The game you have now, day ${day(g.t)}, ${clock(g.t)}, will be lost unless you put it in a slot first.` : '';
    };
  pageOpen(
    'saves',
    `<h1>Saved games</h1>${why ? `<p class="small dim">${why}</p>` : ''}${SAVEUI.note ? `<p role="status" class="small ${SAVEUI.bad ? 'k-bad' : 'k-good'}">${SAVEUI.note}</p>` : ''}
    <div class="slot"><h2>Automatic</h2><div class="slotrow"><div>${auto ? saveWords(auto) : '<span class="dim">Empty</span>'}</div>${auto && SETUI.from === 'start' ? '<button data-load="auto">Continue</button>' : ''}</div><p class="small dim">Kept every few seconds while you play, and erased when that game ends.</p></div>
    ${SLOTS.map(n => {
      const s = loadSave(slotKey(n));
      return `<div class="slot"><h2>Slot ${n}</h2><div class="slotrow"><div>${s ? saveWords(s) : '<span class="dim">Empty</span>'}</div><button data-save="${n}" ${why ? 'disabled' : ''}>Save here</button><button data-load="${n}" ${s ? '' : 'disabled'}>Load</button></div>${
        s ? ask('save' + n, `Day ${day(s.t)} in this slot will be replaced.`, 'Replace it') + ask('load' + n, lose(s), 'Load it anyway') : ''
      }</div>`;
    }).join('')}
    <p class="small dim">Saved games stay in this browser, on this computer and this page. Clearing the browser's data erases them.</p>
    <button class="big on" data-page-back>${pageBackWord()}</button>`,
  );
}
$('titleCard').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset,
    put = n => {
      const ok = saveSlot(n);
      SAVEUI.bad = !ok;
      SAVEUI.note = ok ? `Saved in slot ${n}.` : 'It could not be saved. The browser is out of room, or keeps nothing for this page.';
      SAVEUI.sure = null;
      drawSaves();
    },
    get = n => {
      if (!loadSlot(slotKey(n))) drawSaves();
    };
  if ('no' in d) {
    SAVEUI.sure = null;
    drawSaves();
  } else if (d.yes) d.yes.startsWith('save') ? put(+d.yes.slice(4)) : get(+d.yes.slice(4));
  else if (d.save) {
    const s = loadSave(slotKey(d.save)),
      g = nowPlaying();
    if (s && !(g && sameGame(g, s))) {
      SAVEUI.sure = 'save' + d.save;
      SAVEUI.note = '';
      drawSaves();
    } else put(+d.save);
  } else if (d.load === 'auto') loadSlot(SAVE);
  else if (d.load) {
    if (atStake(loadSave(slotKey(d.load)))) {
      SAVEUI.sure = 'load' + d.load;
      SAVEUI.note = '';
      drawSaves();
    } else get(+d.load);
  }
});
$('bSaves').onclick = openSaves;
