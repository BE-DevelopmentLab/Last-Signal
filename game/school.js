// Rachel is a teacher: at camp she learns any role from whoever has it, or from books, and teaches the others. Rules only.
// On a person: roles, what they can do. G.lesson: who learns, which role, and the minutes of lessons left. Numbers in LESSON in data.js.
const teacher = () => G.people.find(p => p.skill === 'teacher' && p.st !== 'gone'),
  atLesson = p => !!p && !p.wound && campPeople().includes(p);
// Saved before December 24, 2026: other jobs, and nobody could learn
function fitRoles(g) {
  for (const p of g.people) {
    const now = PEOPLE.find(q => q.id === p.id);
    if (!now || p.roles) continue;
    for (const k of ['name', 'skill', 'kit', 'wears', 'bio']) p[k] = now[k];
    p.roles = [...now.roles];
  }
}
// What someone at camp could be taught now
function rolesFor(p) {
  const T = teacher();
  if (!T || !atLesson(T) || !atLesson(p) || p.st === 'held') return [];
  const mine = p.roles || [];
  if (p === T) return Object.keys(ROLE_DOES).filter(k => !mine.includes(k));
  return mine.length < LESSON.most - (p.vol ? 1 : 0) ? T.roles.filter(k => !mine.includes(k)) : [];
}
const lessonHours = (p, role) => (p !== teacher() ? LESSON.teach : campPeople().some(q => q !== p && knows(q, role) && !q.wound) ? LESSON.learn : LESSON.books);
function startLesson(id, role) {
  const p = P(id);
  if (G.lesson) return 'One lesson at a time.';
  if (!p || !rolesFor(p).includes(role)) return 'They both have to be at camp and well.';
  G.lesson = { who: id, role, left: lessonHours(p, role) * 60 };
  return null;
}
function lessonStep(dt) {
  const l = G.lesson;
  if (!l) return;
  const p = P(l.who),
    T = teacher();
  if (!T || !p || p.st === 'gone') {
    G.lesson = null;
    return;
  }
  const h = (G.t / 60) % 24;
  if (!atLesson(p) || !atLesson(T) || h < LESSON.day[0] || h > LESSON.day[1]) return;
  l.left -= dt * ([p.id, T.id].includes(G.camp.operator) ? LESSON.busy : 1);
  if (l.left > 0) return;
  G.lesson = null;
  p.roles = [...(p.roles || []), l.role];
  if (p.vol && l.role === 'soldier') p.trained = true;
  log('good', p === T ? `${p.name} has learned ${ROLE_DOES[l.role]}, and can teach it.` : `${T.name} has taught ${p.name} ${ROLE_DOES[l.role]}.`, G.camp);
}
// Every role someone has beyond their job, in words
const learned = p => {
  const own = (PEOPLE.find(q => q.id === p.id) || { roles: [] }).roles;
  return (p.roles || []).filter(k => !own.includes(k));
};
