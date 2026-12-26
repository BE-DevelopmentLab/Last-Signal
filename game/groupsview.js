// How resistance groups look and are ordered on the commander map: the list on the left, their order bar, the menu at a spot,
// the card on which a leader is chosen, and their marks on the map. Everything here goes by what camp believes (g.rep, G.known.offers).
// The rules are in groups.js.
S.groupAsk = true; // someone is here to choose a leader

const knownGroups = () => (G.groups || []).filter(g => g.told),
  pickedGroup = () => knownGroups().find(g => g.id === UI.grp) || null,
  leaderOf = g => (P(g.leader) ? P(g.leader).name : 'nobody'),
  // a word or two for the list
  missedWords = g => (g.rep.missed ? `missed ${g.rep.missed > 1 ? g.rep.missed + ' check-ins' : 'a check-in'}, ` : ''),
  groupWords = g => {
    const r = groupReach(g);
    return r === 'over'
      ? '<span class="k-bad">gone</span>'
      : r === 'led'
        ? esc(g.rep.note)
        : esc(g.rep.note) +
          (r === 'net'
            ? ''
            : `, <span class="${g.rep.missed ? 'k-bad' : 'k-warn'}">${missedWords(g)}${r === 'code' ? 'old code, ' : ''}heard ${ago(g.rep.t)}</span>`);
  },
  // the next hour at which a group with set times should call
  nextCheck = () => {
    const h = hour(),
      n = GROUPS.checks.find(c => c > h) ?? GROUPS.checks[0];
    return String(n).padStart(2, '0') + ':00';
  },
  // how an order would reach them, as far as camp can tell
  groupContact = g => {
    const r = groupReach(g),
      last = `Last heard at ${clock(g.rep.t)}, ${ago(g.rep.t)}`;
    return r === 'over'
      ? 'This group is no more.'
      : r === 'led'
        ? `${first(g.rep.led)} leads them. Give the orders to ${first(g.rep.led)}.`
        : r === 'net'
          ? `On the radio now, so you see where they are. Next check-in ${nextCheck()}.`
          : r === 'code'
            ? `They do not have today's code. ${last}. A runner has to take them the order, and the code with it.`
            : r === 'silent'
              ? `Their radio is off, as you ordered. ${last}. Only a runner reaches them.`
              : r === 'listen'
                ? `They listen, and call only when it matters. ${last}, and this is where they were then.`
                : `${g.rep.missed ? `They have ${missedWords(g).replace(', ', '')}. ` : 'No contact. '}${last}, and this is where they were then. A runner has to take them the order, or someone can go and find out.`;
  };
// What a group can be told. [button, what to click, tip]
const GROUP_AIMS = {
  watch: ['Watch', 'Click the place they should watch', 'Four hours from hiding, then a report. How good it is depends on who leads them'],
  raid: ['Raid', 'Click the post or place they should raid', 'They wait for dark and go in. It can go badly wrong'],
  convoy: ['Stop a convoy', 'Click the stretch of road where they should lie in wait', 'Up to eight hours by the road. What they take, they hide for you'],
};
// The list on the left, under the six
function groupList() {
  let h = '';
  for (const g of knownGroups())
    h += `<button class="team ${UI.grp === g.id ? 'sel' : ''}" data-grp="${g.id}" title="${esc(`Led by ${leaderOf(g)}. ${groupContact(g)}`)}"><b><i style="background:#8a7d5a"></i>${esc(g.name)}, ${g.rep.n}</b><span class="st">${groupWords(g)}</span></button>`;
  if (h) h = `<div id="grps">${h}</div>`;
  for (const [id, k] of Object.entries(G.known.offers || {}))
    h += k.ask
      ? `<button class="team" data-gask="${id}"><b>${esc(PLACE[id].name)}: choose a leader</b><span class="st">${k.list.length} wait</span></button>`
      : `<p class="small dim">${esc(PLACE[id].name)}: ${esc(k.list[k.pick].name)} is to lead the group. Word is on its way.</p>`;
  return h;
}
// The order bar of a picked group
function groupBar() {
  const g = pickedGroup();
  if (!g || UI.field) return '';
  const r = groupReach(g),
    b = (attr, text, tip, on) => `<button ${attr} title="${esc(tip || '')}" class="${on ? 'on' : ''}">${text}</button>`;
  let h = `<div class="ohead"><b>${esc(g.name)}</b><span>${esc(`${g.rep.n} people, led by ${leaderOf(g)}. ${g.rep.note}. ${groupContact(g)}`)}</span></div>`;
  if (r === 'over' || r === 'led') return h;
  if (UI.gaim) h += `<div class="row aim"><b>${GROUP_AIMS[UI.gaim][1]}</b>${b('data-gaim="' + UI.gaim + '"', 'Cancel', 'Esc')}</div>`;
  const sop = g.rep.sop || GROUPS.sop,
    pick1 = (k, name) =>
      `<label title="${esc(GROUPS.limits[k][sop[k]][1])}">${name} <select data-gsop="${k}">${Object.entries(GROUPS.limits[k])
        .map(([v, w]) => `<option value="${v}" ${sop[k] === v ? 'selected' : ''} title="${esc(w[1])}">${w[0]}</option>`)
        .join('')}</select></label>`;
  h += `<div class="row gsop"><b>Standing orders</b>${pick1('fight', 'Fight')}${pick1('far', 'Go')}${pick1('radio', 'Radio')}${pick1('quit', 'Quit')}</div>`;
  return (
    h +
    `<div class="row">${Object.entries(GROUP_AIMS)
      .map(([k, a]) => b(`data-gaim="${k}"`, a[0], a[2], UI.gaim === k))
      .join('')}${b('data-gnow="home"', 'Come home', 'Back to their town, to wait there')}${
      r === 'net'
        ? ''
        : b('data-gnow="find"', 'Find out', 'Someone walks from camp to where they were last heard, and then to their town, and comes back with their news')
    }<label title="Slower, but nothing goes on the air"><input type="checkbox" data-gopt="runner" ${
      UI.grun || !['net', 'listen'].includes(r) ? 'checked' : ''
    } ${!['net', 'listen'].includes(r) ? 'disabled' : ''}> send a runner</label></div><p class="small dim">Or right-click the map. Left alone they find things to do within their standing orders, and report when they can.</p>`
  );
}
function pickGroup(id) {
  pickTeams([]);
  UI.grp = id;
  UI.gaim = null;
  drawLeft(true);
}
// Tells the picked group, and says how the order travels
function groupGive(kind, at, sop) {
  const g = pickedGroup();
  if (!g) return;
  const r = groupOrder(g, kind, at, { how: UI.grun ? 'runner' : '', sop });
  UI.gaim = null;
  toast(
    esc(
      !r.ok
        ? r.why
        : kind === 'find'
          ? `${r.who} is on the way to find out about the ${g.name}.`
          : r.by === 'radio'
            ? `Told the ${g.name} by radio.`
            : r.by === 'voice'
              ? `${r.who} passed the order on to the ${g.name}.`
              : `${r.who} is running the order to the ${g.name}. It takes as long as the walk.`,
    ),
    6000,
  );
  drawLeft(true);
}
// A click in the left panel or the order bar. True if it was one of ours
function groupClick(d, e) {
  if (d.grp) {
    const g = pickedGroup();
    if (g && g.id === d.grp && e.detail > 1) {
      V.tx = V.fx = g.rep.x;
      V.ty = V.fy = g.rep.y;
    }
    pickGroup(UI.grp === d.grp && e.detail < 2 ? null : d.grp);
  } else if (d.gask) {
    UI.gcard = d.gask;
    groupCard();
  } else if (d.gaim) {
    UI.gaim = UI.gaim === d.gaim ? null : d.gaim;
    $('menu').hidden = true;
    drawLeft(true);
  } else if (d.gnow) groupGive(d.gnow, null);
  else return false;
  return true;
}
document.addEventListener('change', e => {
  const d = e.target.dataset || {};
  if (d.gopt === 'runner') UI.grun = e.target.checked;
  if (d.gsop) {
    const k = d.gsop,
      v = e.target.value;
    e.target.blur();
    groupGive('sop', null, { [k]: v });
  }
});
// What the picked group could do at a spot
function groupChoices(p) {
  const { near, post } = spotAt(p),
    at = post || near || p,
    its = [['watch', 'Watch from hiding', GROUP_AIMS.watch[2]]];
  if (post || (near && !G.towns.some(o => o.id === near.id))) its.push(['raid', post ? 'Raid the post' : 'Raid this place', GROUP_AIMS.raid[2]]);
  if (roadKind(p)) its.push(['convoy', 'Stop a convoy here', GROUP_AIMS.convoy[2]]);
  its.push(['home', 'Come home', 'Back to their town, to wait there']);
  return { at, near, post, its };
}
// Right-click with a group picked: the menu. True if a group is picked
function groupCommand(sx, sy) {
  const g = pickedGroup();
  if (!g) return false;
  const p = groundAt(sx, sy);
  if (!p) return true;
  const r = groupReach(g);
  if (r === 'over' || r === 'led') {
    toast(esc(groupContact(g)));
    return true;
  }
  const m = $('menu'),
    c = groupChoices(p);
  m.innerHTML =
    `<b>${esc(c.post ? 'Listening post' : c.near ? c.near.name : 'Grid ' + gridRef(p).slice(0, 2) + ' ' + gridRef(p).slice(2))}</b> <span class="dim small">${esc(g.name)}</span>` +
    c.its.map(i => `<button data-o="${i[0]}">${i[1]}<small>${i[2]}</small></button>`).join('') +
    `<p class="small">${esc(groupContact(g))}</p>`;
  UI.hover = null;
  toast('');
  m.hidden = false;
  m.style.left = clamp(sx, 8, innerWidth - 275) + 'px';
  m.style.top = clamp(sy, 60, Math.max(60, innerHeight - m.offsetHeight - 10)) + 'px';
  m.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    m.hidden = true;
    groupGive(b.dataset.o, c.at);
  };
  return true;
}
// A click on the map while an order for a group waits for its place. True if one did
function groupAim(sx, sy) {
  if (!UI.gaim || !pickedGroup()) return false;
  const p = groundAt(sx, sy);
  if (!p) return true;
  const c = groupChoices(p);
  if (c.its.some(i => i[0] === UI.gaim)) groupGive(UI.gaim, c.at);
  else
    toast(
      UI.gaim === 'convoy'
        ? 'There is no road there for trucks. Pick a spot on a road.'
        : 'There are no soldiers to raid there. Pick a post or a place they hold.',
    );
  return true;
}
// A click on a group's mark picks it
function groupPick(sx, sy) {
  let hit = null,
    bd = 24;
  for (const g of knownGroups()) {
    if (g.rep.over || g.rep.led) continue;
    const s = proj(g.rep.x, g.rep.y, 9 * figScale()),
      q = s.ok ? Math.hypot(s.x - sx, s.y - sy) : 99;
    if (q < bd) {
      bd = q;
      hit = g;
    }
  }
  if (hit) pickGroup(hit.id);
  return !!hit;
}
// What one of the six can do about groups at a spot, for the menu of the map
function groupOrders(p, town, ts) {
  const its = [],
    t = ts[0];
  if (town && town.known) {
    const no = raiseBar(town, true),
      wait = (G.known.offers || {})[town.id];
    if (!groupIn(town.id) || !groupIn(town.id).told)
      its.push([
        'raise',
        wait ? 'Ask again who could lead a group' : 'Raise a group here',
        no ||
          `An hour and a half of talk. They put forward two or three leaders, and you choose. Up to ${GROUPS.most} people, at ${GROUPS.cost} trust each. ${t && (t.bag.ham > 0 || t.bag.frs > 0) ? 'The spare radio they carry stays with the group' : 'Bring a spare radio for them: without one, only a runner reaches them away from home'}`,
      ]);
  }
  for (const g of knownGroups()) {
    if (g.rep.over || g.rep.led || dist(g.rep, p) > 260) continue;
    if (groupReach(g) !== 'net')
      its.push([
        `gfind:${g.id}`,
        `Find out about the ${g.name}`,
        'They look where it was last heard, then ask in its town, bring back its news and give it your code',
      ]);
    if (t && radioFor(g, t))
      its.push([
        `gradio:${g.id}`,
        `Give the ${g.name} a radio`,
        `They take the spare ${t.bag.ham > 0 ? 'ham handheld' : 'walkie-talkie'} from their pack to the group, with today's code and the key list, and come home`,
      ]);
    its.push([
      `glead:${g.id}`,
      `Take command of the ${g.name}`,
      'They go where this one goes and do as they do, more surely than alone. On foot you still play only the six',
    ]);
  }
  if (t && ledGroups(t).length)
    its.push([
      'gleave',
      `Send the ${ledGroups(t)[0].name} home`,
      'They are on their own again, and take your orders by radio or runner. A spare radio stays with them if they have none',
    ]);
  if (roadKind(p) && !town) its.push(['convoy', 'Stop a convoy here', 'Up to eight hours by the road. More guns make it surer. Whoever follows them joins in']);
  return its;
}
// Where such an order is carried out, if it is not where the click was
const groupSpot = o => {
  const g = /^g(lead|find|radio):/.test(o) && grpOf(o.slice(o.indexOf(':') + 1));
  return g ? { x: g.rep.x, y: g.rep.y } : null;
};
// Marks on the map: where each group is, or was when last heard
function groupMarks({ mark, label, flat }) {
  if (UI.intro) return;
  for (const g of knownGroups()) {
    if (g.rep.led) continue;
    const r = groupReach(g),
      on = UI.grp === g.id,
      q = mark(g.rep, r === 'net' ? '#6fd08c' : '#9aa08a', 'dia', on ? 8 : 6);
    if (q)
      label(
        r === 'over' ? `${g.name}: gone` : `${g.name}, ${g.rep.n}${r === 'net' ? '' : `, ${missedWords(g)}last heard ${clock(g.rep.t)}`}`,
        q.x,
        q.y + 20,
        r === 'net' ? (flat ? '#1f6b3a' : '#c9f2d6') : flat ? '#4a4433' : '#d8d6c6',
        on ? 14 : 12,
      );
  }
}
// The demo: where they really are
function groupsTrue({ mark, label, line, flat }) {
  for (const g of liveGroups()) {
    if (ledBy(g)) continue;
    if (g.path.length) line([g, ...g.path], '#6fd08c', 1.5);
    const q = mark(g, '#6fd08c', '', 6);
    if (q) label(`${g.name}: ${groupDoing(g)}`, q.x, q.y - 14, flat ? '#1f6b3a' : '#c9f2d6', 12);
  }
}
// Their figures on the map, fainter the older the news
function groupFigures() {
  for (const g of knownGroups()) {
    if (g.rep.led || g.rep.over) continue;
    const a = G.t - g.rep.t;
    figure(g.rep.x, g.rep.y, new Array(Math.min(9, g.rep.n)).fill('volunteer'), a < 12 ? 1 : clamp(1 - a / 600, 0.35, 0.8));
  }
}

// ---------- The card: who is to lead ----------
const grpBox = document.createElement('section');
grpBox.id = 'grpcard';
grpBox.setAttribute('role', 'dialog');
grpBox.setAttribute('aria-label', 'Choose who leads the group');
grpBox.hidden = true;
$('raid').after(grpBox);
let grpShown = '';
const grpAsked = {};
function groupCard() {
  const K = G.known.offers || {};
  // a new offer opens by itself, once
  if (!UI.title && !UI.field && !UI.gcard) {
    const id = Object.keys(K).find(i => K[i].ask && grpAsked[i] !== K[i].t);
    if (id) {
      grpAsked[id] = K[id].t;
      UI.gcard = id;
      setSpeed(0);
    }
  }
  const k = UI.gcard && K[UI.gcard];
  if (!k || !k.ask || UI.title || FILM.on) UI.gcard = null;
  const key = UI.gcard ? UI.gcard + k.t : '';
  if (key === grpShown) return;
  grpShown = key;
  grpBox.hidden = !key;
  if (!key) return;
  $('menu').hidden = true;
  grpBox.innerHTML =
    `<h2>${esc(PLACE[UI.gcard].name)} will stand behind a group</h2><p>${esc(first(k.by))} asked around. These could lead it. This is what the neighbors say of each, and neighbors are not always right. Whoever you choose leads up to ${GROUPS.most} people, and you will not be there when it counts.</p>` +
    k.list
      .map((c, i) => `<button data-glead="${i}"><b>${esc(c.name)}</b>, ${esc(c.trade)}<small>“${esc(c.says[0])}” “${esc(c.says[1])}”</small></button>`)
      .join('') +
    '<button data-glead="later" class="dim">Decide later<small>They wait. The choice stays in the list on the left</small></button>';
}
grpBox.addEventListener('click', e => {
  e.stopPropagation();
  const b = e.target.closest('[data-glead]');
  if (!b || !UI.gcard) return;
  const town = UI.gcard,
    i = b.dataset.glead;
  UI.gcard = null;
  if (i !== 'later') {
    const r = chooseLeader(town, +i);
    toast(esc(r.ok ? `${r.who} is told to gather the group${r.by === 'runner' ? ', by runner' : ''}.` : r.why || 'That order could not be sent.'), 6000);
  }
  groupCard();
  if (!UI.speed) setSpeed(1);
  drawLeft(true);
});
