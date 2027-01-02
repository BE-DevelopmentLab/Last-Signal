// node fate.many.js [games] [first]: whole weeks with groups, where everything on the page is pressed by chance, and every game is saved and
// loaded on the way. Nothing may break, and nothing that only the game knows may be on the page
const fs = require('fs'),
  n = +process.argv[2] || 20,
  from = +process.argv[3] || 1,
  read = f => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8'),
  L = require('../../tests/load.js')(
    ['english.js', 'solver.js', 'data.js', 'world.js', 'sim.js'],
    `(()=>{S.solve=(m,c,cb)=>cb({text:m});\n${['raidplan', 'raidblock', 'blocks', 'remain', 'planhud', 'ridge', 'fate', 'visit', 'grouphud'].map(read).join('\n')}
return {newGame,step,fitGame,order,P,PLACE,leads,ledBy,grp,grpOf,newGroup,teamOf,townOf,groupOrder,endGroup,drop,GH,groupOpen,groupHud,groupMouse,atCamp,ridgeGroup,planCall,load:s=>{G=JSON.parse(s);fitGame(G);return G}}})()`,
  ),
  T = {};
const count = k => (T[k] = (T[k] || 0) + 1);
for (let s = from; s < from + n; s++) {
  let x = s * 7919;
  const rnd = () => ((x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff), x / 0x7fffffff),
    any = A => A[Math.floor(rnd() * A.length)];
  let G = L.newGame(s);
  G.camp.operator = 'rachel';
  for (const town of ['RICECREEK', 'RICEBEND']) {
    Object.assign(L.townOf(town), { ally: true, known: true, trust: 60 + rnd() * 40, radio: rnd() < 0.7, pool: 12 });
    const t = L.teamOf('EMILY'),
      g = L.grp(() =>
        L.newGroup(L.townOf(town), { name: 'Leader ' + town, trade: 'hunter', skill: 0.6, trait: any(['careful', 'hothead', 'proud', 'steady']) }, 5, t),
      );
    Object.assign(g, { radio: 'ham', told: G.t, key: G.key, sched: [...G.sched] });
    g.rep.key = G.key;
  }
  try {
    for (let h = 0; h < 24 * 14 && !G.over; h++) {
      Object.assign(G.camp, { food: 60, batt: 20 });
      for (let i = 0; i < 60; i++) L.step(1);
      if (G.over) break;
      if (h % 50 === 49) G = L.load(JSON.stringify(G));
      // now and then one of the six leads a group, and sometimes falls
      const live = G.groups.filter(g => !g.over && !g.silent && !g.ridge),
        g = live.length && any(live),
        t = G.teams.find(q => q.people.length === 1 && q.people[0] !== 'rachel' && L.leads(q).length);
      if (g && t && !L.ledBy(g) && rnd() < 0.02) L.order(t, { kind: 'glead', to: g.id, x: g.x, y: g.y, how: 'hidden' }, { byRunner: true });
      if (g && L.ledBy(g) && rnd() < 0.05) {
        const q = L.ledBy(g);
        for (const p of L.leads(q)) L.drop(q, p, rnd() < 0.5 ? 'captured' : 'gone');
        L.endGroup(q);
        count(g.silent ? 'silent' : g.over ? 'broke up' : 'carried on');
      }
      if (rnd() < 0.05 && G.groups.length)
        L.groupOrder(any(G.groups), any(['watch', 'raid', 'convoy', 'home']), any([L.PLACE.ORCHARD, L.PLACE.FARM, L.PLACE.GARAGE]));
      if (rnd() < 0.3) {
        L.groupOpen();
        for (let i = 0; i < 4; i++) {
          const A = L.groupHud(1920, 1080),
            text = A.filter(e => e[0] === 't')
              .map(e => e[1])
              .join('\n');
          if (/undefined|NaN|null|\[object/.test(text)) throw Error('words: ' + text.match(/.*(undefined|NaN|null|\[object).*/)[0]);
          const q = L.GH.hits.length && any(L.GH.hits);
          if (!q || q.act.shut) break;
          count(Object.keys(q.act)[0]);
          for (const w of ['move', 'down', 'up']) L.groupMouse(w, q.x + 3, q.y + 3);
        }
      }
    }
  } catch (e) {
    console.log('FAIL game', s, 'day', (G.t / 1440).toFixed(1), e.stack.split('\n').slice(0, 5).join('\n'));
    process.exitCode = 1;
  }
  if (L.ridgeGroup()) count('met the hills');
  for (const g of G.groups) if (g.turned) count('captured and answering');
  if (G.towns.some(o => o.id === 'RIDGE')) (console.log('FAIL a town too many', s), (process.exitCode = 1));
}
console.log(JSON.stringify(T));
