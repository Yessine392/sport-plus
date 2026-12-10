/* ─────────── MOTIVATION ───────────
   Séries, défis de la semaine et du mois, badges, objectifs perso, fête des records en fin de séance.
   Tout se recalcule depuis S.hist, S.log et S.body ; S.mot ne garde que ce qui a déjà été fêté et les objectifs. */
function mot(){
  if(S.mot && typeof S.mot === 'object'){ S.mot.seen = S.mot.seen || {}; S.mot.chal = S.mot.chal || {}; S.mot.goals = Array.isArray(S.mot.goals) ? S.mot.goals : []; return S.mot; }
  S.mot = {seen:{}, chal:{}, goals:[]};
  const now = Date.now();                      /* premier passage : ce qui est déjà acquis compte sans être fêté */
  BADGES.forEach(b => { if(badgeVal(b) >= b.n) S.mot.seen[b.id] = now - 30*DAY; });
  chalList().forEach(c => { if(c.v >= c.n) S.mot.chal[c.key] = now - 30*DAY; });
  save();
  return S.mot;
}

/* ── Contexte calculé une fois par rendu ── */
let MX = null;
function motCtx(){
  if(MX && MX.at === S.hist.length + '/' + Object.keys(S.log).length + '/' + S.body.length + '/' + (S.mot ? Object.keys(S.mot.chal).length : 0)) return MX;
  const H = S.hist, st = computeStats(), ex = new Set(), hrs = H.map(x => new Date(x.d).getHours());
  H.forEach(x => (x.ids || []).forEach(id => ex.add(id)));
  Object.keys(S.log).forEach(id => { if(S.log[id].length) ex.add(id); });
  let prs = 0, sets = 0; Object.values(S.log).forEach(L => { prs += prEvents(L).length; sets += L.length; });
  /* meilleure série de semaines à l'objectif, sur tout l'historique */
  let wBest = 0, run = 0;
  if(H.length){ const cnt = {}; H.forEach(x => { const w = weekStart(x.d); cnt[w] = (cnt[w]||0) + 1; });
    for(let w = weekStart(Math.min(...H.map(x=>x.d))); w <= Date.now(); w = weekStart(w + 8*DAY)){ run = (cnt[w]||0) >= S.goal ? run + 1 : 0; wBest = Math.max(wBest, run); } }
  /* les 5 groupes dans une même semaine */
  const wk = {}; H.forEach(x => { const w = weekStart(x.d); wk[w] = wk[w] || new Set(); Object.keys(x.cats || {}).forEach(c => c !== 'mob' && wk[w].add(c)); });
  MX = {at: S.hist.length + '/' + Object.keys(S.log).length + '/' + S.body.length + '/' + (S.mot ? Object.keys(S.mot.chal).length : 0),
    n: H.length, m: st.mins, dBest: st.best, wBest, prs, sets, ex: ex.size,
    cats: Math.max(0, ...Object.values(wk).map(s => s.size)),
    modes: new Set(H.map(x => x.mode)).size, fmts: new Set(H.map(x => x.fmt).filter(Boolean)).size,
    early: hrs.some(h => h < 8) ? 1 : 0, late: hrs.some(h => h >= 21) ? 1 : 0,
    long: Math.max(0, ...H.map(x => x.m)), body: S.body.length, chal: S.mot ? Object.keys(S.mot.chal).length : 0};
  return MX;
}

/* ── Badges : k = mesure du contexte, n = seuil ── */
const BADGES = [
  {id:'s1',   i:'🌱', t:'Premier pas',       k:'n',     n:1,    d:'Terminer une première séance'},
  {id:'s10',  i:'🔩', t:'Dix de plus',       k:'n',     n:10,   d:'10 séances'},
  {id:'s25',  i:'⚙️', t:'Rodé',              k:'n',     n:25,   d:'25 séances'},
  {id:'s50',  i:'🛠️', t:'Forgeron',          k:'n',     n:50,   d:'50 séances'},
  {id:'s100', i:'🏛️', t:'Centurion',         k:'n',     n:100,  d:'100 séances'},
  {id:'s250', i:'🗿', t:'Inébranlable',      k:'n',     n:250,  d:'250 séances'},
  {id:'m300', i:'⏱️', t:'5 heures',          k:'m',     n:300,  d:"300 minutes d'entraînement"},
  {id:'m1000',i:'⌛', t:'Mille minutes',     k:'m',     n:1000, d:"1 000 minutes d'entraînement"},
  {id:'m3000',i:'🕰️', t:'50 heures',         k:'m',     n:3000, d:"3 000 minutes d'entraînement"},
  {id:'d3',   i:'🔥', t:'Trois de suite',    k:'dBest', n:3,    d:"3 jours d'affilée"},
  {id:'d5',   i:'☄️', t:'Cinq de suite',     k:'dBest', n:5,    d:"5 jours d'affilée"},
  {id:'w2',   i:'📅', t:'Bien parti',        k:'wBest', n:2,    d:"Objectif de la semaine tenu 2 semaines d'affilée"},
  {id:'w4',   i:'🗓️', t:'Un mois carré',     k:'wBest', n:4,    d:"Objectif tenu 4 semaines d'affilée"},
  {id:'w12',  i:'🏅', t:'Trimestre solide',  k:'wBest', n:12,   d:"Objectif tenu 12 semaines d'affilée"},
  {id:'w26',  i:'👑', t:'Demi-année',        k:'wBest', n:26,   d:"Objectif tenu 26 semaines d'affilée"},
  {id:'p1',   i:'🏆', t:'Premier record',    k:'prs',   n:1,    d:'Battre un record personnel'},
  {id:'p10',  i:'🥇', t:'Collectionneur',    k:'prs',   n:10,   d:'10 records battus'},
  {id:'p50',  i:'💎', t:'Machine à records', k:'prs',   n:50,   d:'50 records battus'},
  {id:'x20',  i:'🧭', t:'Curieux',           k:'ex',    n:20,   d:'20 exercices différents'},
  {id:'x60',  i:'🗺️', t:'Explorateur',       k:'ex',    n:60,   d:'60 exercices différents'},
  {id:'cat5', i:'🎯', t:'Corps complet',     k:'cats',  n:5,    d:'Poussée, tirage, jambes, gainage et cardio dans la même semaine'},
  {id:'mod3', i:'🌍', t:'Tout terrain',      k:'modes', n:3,    d:'Une séance à la maison, au parc et avec matériel'},
  {id:'fmt3', i:'🔀', t:'Touche-à-tout',     k:'fmts',  n:3,    d:'Essayer 3 formats de séance'},
  {id:'am',   i:'🌅', t:'Lève-tôt',          k:'early', n:1,    d:'Finir une séance avant 8 h'},
  {id:'pm',   i:'🌙', t:'Oiseau de nuit',    k:'late',  n:1,    d:'Finir une séance après 21 h'},
  {id:'l45',  i:'🧱', t:'Endurant',          k:'long',  n:45,   d:'Une séance de 45 minutes'},
  {id:'b5',   i:'📏', t:'Suivi sérieux',     k:'body',  n:5,    d:'Noter 5 fois ses mensurations'},
  {id:'c5',   i:'⚡', t:'Relevé !',          k:'chal',  n:5,    d:'Réussir 5 défis'},
  {id:'c20',  i:'🌟', t:'Chasseur de défis', k:'chal',  n:20,   d:'Réussir 20 défis'},
];
const badgeVal = b => motCtx()[b.k] || 0;

/* ── Défis : 3 par semaine, 1 par mois, tirés d'après la date (les mêmes pour toute la semaine) ── */
function periodData(from, to){
  const H = S.hist.filter(x => x.d >= from && x.d < to), cats = {}, before = new Set();
  H.forEach(x => Object.entries(x.cats || {}).forEach(([c, n]) => cats[c] = (cats[c]||0) + n));
  S.hist.filter(x => x.d < from).forEach(x => (x.ids || []).forEach(id => before.add(id)));
  Object.entries(S.log).forEach(([id, L]) => { if(L.some(y => y.d < from)) before.add(id); });
  const fresh = new Set(); H.forEach(x => (x.ids || []).forEach(id => { if(!before.has(id)) fresh.add(id); }));
  const ps = periodSums(from, to);
  return {H, ps, cats, fresh: fresh.size, days: new Set(H.map(x => dayKey(x.d))).size,
    groups: Object.keys(cats).filter(c => c !== 'mob').length, early: H.filter(x => new Date(x.d).getHours() < 9).length,
    long: Math.max(0, ...H.map(x => x.m))};
}
const lvF = () => [.5, .7, 1, 1.3, 1.6][S.level] || 1;
const r5 = v => Math.max(5, Math.round(v / 5) * 5);
const CH_WEEK = [
  {id:'min',  f: () => ({n: r5(S.goal * 20 * lvF()), t: n => `${n} minutes d'entraînement`}), v: p => p.ps.m},
  {id:'days', f: () => ({n: Math.min(5, Math.max(2, S.goal)), t: n => `S'entraîner ${n} jours différents`}), v: p => p.days},
  {id:'grp',  f: () => ({n: 4, t: n => `Travailler ${n} groupes musculaires`}), v: p => p.groups},
  {id:'pr',   f: () => ({n: 1, t: () => 'Battre un record personnel'}), v: p => p.ps.prs},
  {id:'sets', f: () => ({n: r5(S.goal * 6 * lvF()), t: n => `Noter ${n} séries`}), v: p => p.ps.sets},
  {id:'new',  f: () => ({n: 2, t: n => `Essayer ${n} nouveaux exercices`}), v: p => p.fresh},
  {id:'am',   f: () => ({n: 1, t: () => 'Une séance avant 9 h'}), v: p => p.early},
  {id:'long', f: () => ({n: r5(25 * lvF() + 5), t: n => `Une séance d'au moins ${n} min`}), v: p => p.long},
  {id:'cdo',  f: () => ({n: r5(8 * lvF()), t: n => `${n} séries de cardio`}), v: p => p.cats.cardio || 0},
  {id:'core', f: () => ({n: r5(8 * lvF()), t: n => `${n} séries de gainage`}), v: p => p.cats.core || 0},
  {id:'reps', f: () => ({n: r5(250 * lvF()), t: n => `${n} répétitions au total`}), v: p => p.ps.reps},
];
const CH_MONTH = [
  {id:'mn', f: () => ({n: S.goal * 4, t: n => `${n} séances dans le mois`}), v: p => p.ps.n},
  {id:'mm', f: () => ({n: r5(S.goal * 80 * lvF()), t: n => `${n} minutes dans le mois`}), v: p => p.ps.m},
  {id:'mp', f: () => ({n: 5, t: n => `${n} records battus`}), v: p => p.ps.prs},
  {id:'mx', f: () => ({n: 8, t: n => `${n} nouveaux exercices essayés`}), v: p => p.fresh},
];
const hash = s => { let h = 2166136261; for(const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function chalList(now = Date.now()){
  const w = weekStart(now), d = new Date(now), m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), m1 = new Date(d.getFullYear(), d.getMonth()+1, 1).getTime();
  const pick = [...CH_WEEK].sort((a, b) => hash(w + a.id) - hash(w + b.id)).slice(0, 3);
  const pw = periodData(w, w + 7*DAY), pm = periodData(m0, m1), mc = CH_MONTH[hash('m' + m0) % CH_MONTH.length];
  const mk = (c, p, key, per, end) => { const o = c.f(); return {key, per, end, n: o.n, t: o.t(o.n), v: Math.min(o.n, c.v(p))}; };
  return [...pick.map(c => mk(c, pw, `w${w}:${c.id}`, 'sem', w + 7*DAY)), mk(mc, pm, `m${m0}:${mc.id}`, 'mois', m1)];
}

/* ── Objectifs perso : record sur un exercice, poids de corps, nombre de séances ── */
function exMetric(id){
  const L = S.log[id] || [], e = EX[id];
  if(L.some(x => x.kg != null) || (e && e.kg)) return {u:'kg', get: () => Math.max(0, ...L.map(x => x.kg || 0))};
  if((e && e.type === 'time') || (L.length && !L.some(x => x.r))) return {u:'s', get: () => Math.max(0, ...L.map(x => x.s || 0))};
  return {u:'rép.', get: () => Math.max(0, ...L.map(x => x.r || 0))};
}
function goalState(g){
  if(g.k === 'ex'){ const m = exMetric(g.id), cur = m.get(); return {cur, pct: Math.min(1, (cur - g.from) / ((g.n - g.from) || 1)), ok: cur >= g.n, txt: `${fmtN(cur,1)} / ${fmtN(g.n,1)} ${m.u}`}; }
  if(g.k === 'w'){ const l = bodyLast('w'), cur = l ? l.w : g.from, down = g.n < g.from;
    return {cur, pct: Math.max(0, Math.min(1, (g.from - cur) / ((g.from - g.n) || 1))), ok: down ? cur <= g.n : cur >= g.n, txt: `${fmtN(cur,1)} kg · cible ${fmtN(g.n,1)} kg`}; }
  const cur = S.hist.filter(x => x.d >= g.at).length;
  return {cur, pct: Math.min(1, cur / g.n), ok: cur >= g.n, txt: `${cur} / ${g.n} séances`};
}
const goalName = g => g.k === 'ex' ? (EX[g.id] ? EX[g.id].name : 'Exercice') : g.k === 'w' ? 'Poids de corps' : 'Séances';
const goalLeft = g => { if(!g.by) return ''; const d = Math.ceil((g.by - Date.now()) / DAY); return d < 0 ? 'échéance passée' : d === 0 ? "aujourd'hui" : `J-${d}`; };
/* Objectifs atteints depuis le dernier passage : on les date (une seule fête). */
function goalsCheck(){
  const out = []; mot().goals.forEach(g => { if(!g.done && goalState(g).ok){ g.done = Date.now(); out.push(g); } });
  if(out.length) save();
  return out;
}

/* ── Fête : badges et défis nouvellement acquis ── */
function motSync(){
  const M = mot(), now = Date.now(); MX = null;
  const nb = BADGES.filter(b => !M.seen[b.id] && badgeVal(b) >= b.n); nb.forEach(b => M.seen[b.id] = now);
  const nc = chalList().filter(c => c.v >= c.n && !M.chal[c.key]); nc.forEach(c => M.chal[c.key] = now);
  MX = null;
  const nb2 = BADGES.filter(b => !M.seen[b.id] && badgeVal(b) >= b.n); nb2.forEach(b => M.seen[b.id] = now);  /* badges de défis */
  const ng = goalsCheck();
  if(nb.length || nc.length || nb2.length) save();
  return {nb:[...nb, ...nb2], nc, ng};
}
function confetti(){
  if(!S.anim || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'mconf'; box.setAttribute('aria-hidden', 'true');
  const col = ['var(--acc)', '#FF8A6E', '#5BC0FF', '#B79BFF', '#FFD166'];
  for(let i = 0; i < 46; i++){ const s = document.createElement('i');
    s.style.cssText = `left:${Math.random()*100}%;background:${col[i%5]};animation-delay:${Math.random()*.5}s;animation-duration:${1.6+Math.random()*1.4}s;--dx:${(Math.random()-.5)*120}px;--r:${Math.random()*720}deg`;
    box.appendChild(s); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3600);
}

/* ── Fin de séance : records de la séance, défis, badges, objectifs ── */
const _endWorkout = endWorkout;
endWorkout = function(early){
  const was = finished; _endWorkout.apply(this, arguments);
  if(was) return;
  const x = S.hist[0], from = x.d - (x.m + 2) * 60000, recs = [];
  Object.entries(S.log).forEach(([id, L]) => prEvents(L).forEach(y => { if(y.d >= from && EX[id]) recs.push([id, y]); }));
  const best = {}; recs.forEach(([id, y]) => best[id] = y);                 /* un seul record par exercice : le dernier */
  const R = Object.entries(best), {nb, nc, ng} = motSync(), M = mot();
  const w = weekStart(Date.now()), inWeek = S.hist.filter(h => h.d >= w).length, ws = goalStreak();
  const streak = inWeek >= S.goal ? `Objectif de la semaine atteint${ws > 1 ? ` : ${ws} semaines d'affilée` : ''} ✅`
    : `Encore ${S.goal - inWeek} séance${S.goal - inWeek > 1 ? 's' : ''} cette semaine pour l'objectif.`;
  let box = $('#dn-mot'); if(!box){ box = document.createElement('div'); box.id = 'dn-mot'; $('#ov-done .acts').before(box); }
  box.innerHTML = `<p class="dn-wk">${streak}</p>
    ${R.length ? `<div class="dn-blk"><h5>🏆 Record${R.length > 1 ? 's' : ''} battu${R.length > 1 ? 's' : ''}</h5>${R.slice(0, 5).map(([id, y]) => {
        const old = prEvents(S.log[id]).filter(z => z.d < y.d).pop() || [...S.log[id]].sort((a,b)=>a.d-b.d)[0];
        return `<div class="dn-r"><span>${esc(EX[id].name)}</span><b>${fmtSet(y)}</b>${old && old !== y ? `<i>avant ${fmtSet(old)}</i>` : ''}</div>`; }).join('')}</div>` : ''}
    ${nc.length ? `<div class="dn-blk"><h5>⚡ Défi${nc.length > 1 ? 's' : ''} réussi${nc.length > 1 ? 's' : ''}</h5>${nc.map(c => `<div class="dn-r"><span>${esc(c.t)}</span><b>${c.per === 'mois' ? 'du mois' : 'de la semaine'}</b></div>`).join('')}</div>` : ''}
    ${ng.length ? `<div class="dn-blk"><h5>🎯 Objectif atteint</h5>${ng.map(g => `<div class="dn-r"><span>${esc(goalName(g))}</span><b>${esc(goalState(g).txt)}</b></div>`).join('')}</div>` : ''}
    ${nb.length ? `<div class="dn-blk"><h5>Nouveau badge</h5><div class="dn-bdg">${nb.map(b => `<span><em>${b.i}</em>${esc(b.t)}</span>`).join('')}</div></div>` : ''}`;
  if(!early && (R.length || nc.length || nb.length || ng.length)) setTimeout(confetti, 250);
};
const _closeDone = closeDone;
closeDone = function(){ const b = $('#dn-mot'); if(b) b.innerHTML = ''; _closeDone.apply(this, arguments); };

/* ── Accueil : série et défis de la semaine en un coup d'œil ── */
function weekLine(){
  const w = weekStart(Date.now()), n = S.hist.filter(h => h.d >= w).length, gs = goalStreak(), left = 7 - (new Date().getDay() + 6) % 7;
  if(n >= S.goal) return `<b>${gs} semaine${gs > 1 ? 's' : ''}</b> d'affilée à l'objectif. Bravo, la série continue.`;
  const need = S.goal - n;
  if(need > left) return gs ? `La série de ${gs} semaine${gs > 1 ? 's' : ''} va s'arrêter. Chaque séance compte quand même : on repart lundi.` : 'Nouvelle semaine lundi : bonne occasion de lancer une série.';
  return `${gs ? `<b>${gs} semaine${gs > 1 ? 's' : ''}</b> d'affilée. ` : ''}Encore <b>${need} séance${need > 1 ? 's' : ''}</b> en ${left} jour${left > 1 ? 's' : ''} pour ${gs ? 'la prolonger' : 'tenir l\'objectif'}.`;
}
const bar = (v, n) => `<span class="mbarx"><i style="width:${Math.round(Math.min(1, v / n) * 100)}%"></i></span>`;
function renderMotivHome(){
  let el = $('#motiv'); if(!el){ el = document.createElement('div'); el.id = 'motiv'; const r = $('#redo'); r.parentNode.insertBefore(el, r); }
  if(!S.hist.length){ el.innerHTML = ''; return; }
  const C = chalList().slice(0, 3);
  el.innerHTML = `<button class="mcard" onclick="openMotiv()">
    <div class="mc-top"><span class="eyebrow">Défis de la semaine</span><span class="mc-n">${C.filter(c => c.v >= c.n).length}/3 ›</span></div>
    <p class="mc-wk">${weekLine()}</p>
    ${C.map(c => `<div class="mc-c ${c.v >= c.n ? 'ok' : ''}"><span>${c.v >= c.n ? '✓ ' : ''}${esc(c.t)}</span>${bar(c.v, c.n)}</div>`).join('')}
  </button>`;
}

/* ── Stats : section complète ── */
function renderMotiv(){
  let el = $('#motivst');
  if(!el){ const at = $('#bilan').previousElementSibling; el = document.createElement('div'); el.id = 'motivst'; at.before(el); }
  motSync();
  const M = mot(), C = chalList(), G = M.goals.filter(g => !g.done), D = M.goals.filter(g => g.done).slice(-3).reverse();
  const got = BADGES.filter(b => M.seen[b.id]), now = Date.now();
  const done = Object.keys(M.chal).length;
  el.innerHTML = `<div class="sec-head"><h2 class="sec">Défis</h2><span class="eyebrow mut">${done} réussi${done > 1 ? 's' : ''}</span></div>
    <p class="mnote" style="margin:-4px 0 10px">${weekLine()}</p>
    <div class="mchal">${C.map(c => { const ok = c.v >= c.n, d = Math.ceil((c.end - now) / DAY);
      return `<div class="mch ${ok ? 'ok' : ''} ${c.per === 'mois' ? 'mo' : ''}"><div class="mch-t">${c.per === 'mois' ? '<span class="eyebrow">Défi du mois</span>' : ''}<h4>${ok ? '✓ ' : ''}${esc(c.t)}</h4>
        <p>${ok ? 'Réussi' : `encore ${d} jour${d > 1 ? 's' : ''}`}</p></div><div class="mch-v">${ok ? '' : `${fmtN(c.v)}<i>/${fmtN(c.n)}</i>`}</div>${bar(c.v, c.n)}</div>`; }).join('')}</div>
    <div class="sec-head"><h2 class="sec">Objectifs</h2><button class="lnk" onclick="openGoalForm()">＋ Ajouter</button></div>
    ${G.length || D.length ? `<div class="hist">${G.map(g => { const s = goalState(g), i = M.goals.indexOf(g);
        return `<div class="hrow mgoal"><div class="hb"><h4>${esc(goalName(g))}</h4><p>${esc(s.txt)}${g.by ? ' · ' + goalLeft(g) : ''}</p>${bar(s.pct, 1)}</div>
          <button class="lnk" onclick="armConfirm(this,'Retirer ?',()=>delGoal(${i}))">Retirer</button></div>`; }).join('')}
      ${D.map(g => `<div class="hrow mgoal ok"><div class="hb"><h4>✓ ${esc(goalName(g))}</h4><p>Atteint le ${fmtD(g.done)} · ${esc(goalState(g).txt)}</p></div>
          <button class="lnk" onclick="armConfirm(this,'Retirer ?',()=>delGoal(${M.goals.indexOf(g)}))">Retirer</button></div>`).join('')}</div>`
      : `<p class="mnote">Fixe-toi un cap : un nombre de tractions, une charge, un poids de corps ou un nombre de séances. Un objectif précis et daté aide plus qu'un vague « faire de mon mieux ».</p>`}
    <div class="sec-head"><h2 class="sec">Badges</h2><span class="eyebrow mut">${got.length} / ${BADGES.length}</span></div>
    <div class="mbadges">${badgeShown().map(b => { const on = !!M.seen[b.id], fresh = on && now - M.seen[b.id] < 3*DAY, v = Math.min(badgeVal(b), b.n);
      return `<button class="mbadge ${on ? 'on' : ''} ${fresh ? 'new' : ''}" onclick="toast(${esc(JSON.stringify(b.t + ' : ' + b.d + (on ? ' ✓' : ` (${fmtN(v)}/${fmtN(b.n)})`)))})" aria-label="${esc(b.t)}, ${on ? 'obtenu' : 'à débloquer'}">
        <em>${on ? b.i : '🔒'}</em><span>${esc(b.t)}</span>${on ? '' : bar(v, b.n)}</button>`; }).join('')}</div>
    ${badgeShown().length < BADGES.length || PG.allBdg ? `<button class="lnk morebtn" onclick="PG.allBdg=!PG.allBdg;renderMotiv()">${PG.allBdg ? 'Voir moins' : `Voir les ${BADGES.length} badges`}</button>` : ''}`;
}
/* Badges obtenus, puis les 8 plus proches d'être débloqués. */
function badgeShown(){
  if(PG.allBdg) return BADGES;
  const M = mot(), near = BADGES.filter(b => !M.seen[b.id]).sort((a, b) => badgeVal(b) / b.n - badgeVal(a) / a.n).slice(0, 8);
  return BADGES.filter(b => M.seen[b.id] || near.includes(b));
}
function openMotiv(){ [...$$('.tab')].find(t => t.dataset.v === 'stats').click(); setTimeout(() => { const e = $('#motivst'); if(e) e.scrollIntoView({behavior:'smooth', block:'start'}); }, 60); }

/* ── Formulaire d'objectif ── */
function openGoalForm(k = 'ex'){
  const ids = Object.keys(S.log).filter(id => EX[id] && S.log[id].length).sort((a, b) => EX[a].name.localeCompare(EX[b].name, 'fr'));
  const lw = bodyLast('w');
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>NOUVEL OBJECTIF</h3><p>Ambitieux mais atteignable en quelques semaines.</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
    <div class="pseg">${[['ex','Exercice'],['w','Poids'],['n','Séances']].map(([x, l]) => `<button class="opt ${k === x ? 'on' : ''}" onclick="openGoalForm('${x}')">${l}</button>`).join('')}</div>
    ${k === 'ex' ? (ids.length ? `<label class="bfield"><span>Exercice</span><select id="gf-id" onchange="goalHint()">${ids.map(id => `<option value="${id}">${esc(EX[id].name)}</option>`).join('')}</select></label>
        <label class="bfield"><span>Viser</span><input type="text" inputmode="decimal" id="gf-n" autocomplete="off"><i id="gf-u"></i></label><p class="mnote" id="gf-h"></p>`
      : `<p class="empty">Note au moins une série pendant une séance pour te fixer un objectif sur un exercice.</p>`)
    : k === 'w' ? `<label class="bfield"><span>Poids visé</span><input type="text" inputmode="decimal" id="gf-n" autocomplete="off" placeholder="${lw ? fmtN(lw.w, 1) : ''}"><i>kg</i></label>
        <p class="mnote">${lw ? `Dernière mesure : ${fmtN(lw.w, 1)} kg le ${fmtD(lw.d)}. La courbe suit tes mensurations.` : "Note d'abord ton poids dans « Corps » plus bas."}</p>`
    : `<label class="bfield"><span>Nombre de séances</span><input type="text" inputmode="numeric" id="gf-n" autocomplete="off" placeholder="${S.goal * 4}"></label>
        <p class="mnote">Compté à partir d'aujourd'hui.</p>`}
    <label class="bfield"><span>Échéance <small style="color:var(--txt3)">(facultatif)</small></span><input type="date" id="gf-by"></label>
    <button class="btn btn-acc" style="margin-top:16px" onclick="saveGoal('${k}')" ${(k === 'ex' && !ids.length) || (k === 'w' && !lw) ? 'disabled' : ''}>Enregistrer</button>`;
  openSheet(); if(k === 'ex' && ids.length) goalHint();
}
function goalHint(){
  const id = $('#gf-id').value, m = exMetric(id), cur = m.get(), step = m.u === 'kg' ? 5 : m.u === 's' ? 15 : Math.max(2, Math.round(cur * .2));
  $('#gf-u').textContent = m.u; $('#gf-n').placeholder = fmtN(cur + step, 1);
  $('#gf-h').textContent = `Ton record actuel : ${fmtN(cur, 1)} ${m.u}`.replace(/\.?$/, '.');
}
function saveGoal(k){
  const raw = $('#gf-n').value.trim(), n = parseFloat((raw || $('#gf-n').placeholder).replace(',', '.').replace(/\s/g, ''));
  const by = $('#gf-by').value ? new Date($('#gf-by').value + 'T23:59').getTime() : 0;
  if(!(n > 0) || n > 5000){ toast('Indique une valeur'); return; }
  const g = {k, n: Math.round(n * 10) / 10, at: Date.now()}; if(by) g.by = by;
  if(k === 'ex'){ g.id = $('#gf-id').value; g.from = exMetric(g.id).get(); if(n <= g.from){ toast('Vise plus haut que ton record'); return; } }
  if(k === 'w'){ g.from = bodyLast('w').w; if(n === g.from){ toast('Choisis un poids différent'); return; } }
  if(k === 'n') g.n = Math.round(n);
  mot().goals.push(g); save(); closeSheet(); renderMotiv(); toast('Objectif enregistré');
}
function delGoal(i){ mot().goals.splice(i, 1); save(); renderMotiv(); }

/* ── Branchements ── */
const _renderHome = renderHome; renderHome = function(){ _renderHome.apply(this, arguments); renderMotivHome(); };
const _renderStats = renderStats; renderStats = function(){ _renderStats.apply(this, arguments); renderMotiv(); };
const _saveBody = saveBody; saveBody = function(){ _saveBody.apply(this, arguments); const r = motSync(); r.ng.forEach(g => toast('🎯 Objectif atteint : ' + goalName(g))); r.nb.forEach(b => toast(b.i + ' Badge : ' + b.t)); renderMotiv(); };

(function(){
  const st = document.createElement('style');
  st.textContent = `
.mcard{display:block;width:100%;text-align:left;background:var(--surf);border:1px solid var(--line);border-radius:var(--r2);padding:15px 16px;margin-top:11px;color:inherit;font:inherit;box-shadow:var(--shadow)}
.mc-top{display:flex;justify-content:space-between;align-items:center}.mc-n{font-size:12px;font-weight:700;color:var(--txt2)}
.mc-wk{font-size:13px;color:var(--txt2);margin:6px 0 10px;line-height:1.4}.mc-wk b{color:var(--txt)}
.mc-c{display:grid;grid-template-columns:1fr 72px;gap:10px;align-items:center;font-size:12.5px;padding:4px 0}.mc-c.ok span:first-child{color:var(--acc);font-weight:600}
.mbarx{display:block;height:6px;border-radius:4px;background:var(--surf3);overflow:hidden}.mbarx i{display:block;height:100%;background:var(--acc);border-radius:4px;transition:width .6s}
.mchal{display:flex;flex-direction:column;gap:8px}
.mch{background:var(--surf);border:1px solid var(--line);border-radius:12px;padding:12px 13px;display:grid;grid-template-columns:1fr auto;gap:8px 12px;align-items:center;box-shadow:var(--shadow)}
.mch .mbarx{grid-column:1/-1}.mch.mo{border-color:var(--acc)}.mch h4{font-size:13.5px;line-height:1.25}.mch .eyebrow{display:block;margin-bottom:3px}
.mch-v{font-family:'Archivo Black';font-size:20px;line-height:1}.mch-v i{font-style:normal;font-size:12px;color:var(--txt3)}
.mch.ok h4{color:var(--acc)}.mch p{font-size:11px;color:var(--txt3);margin-top:2px}
.mgoal .hb{flex:1;min-width:0}.mgoal .mbarx{margin-top:7px}.mgoal.ok h4{color:var(--acc)}.mgoal .lnk{flex:0 0 auto}
.mbadges{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.mbadge{display:flex;flex-direction:column;align-items:center;gap:5px;padding:10px 4px;background:var(--surf);border:1px solid var(--line);border-radius:12px;color:var(--txt3);font:inherit;font-size:10.5px;line-height:1.2;text-align:center;min-height:92px}
.mbadge em{font-style:normal;font-size:24px;filter:grayscale(1);opacity:.45}.mbadge.on{color:var(--txt);border-color:var(--line2)}.mbadge.on em{filter:none;opacity:1}
.mbadge .mbarx{width:80%;height:4px;margin-top:auto}.mbadge.new{border-color:var(--acc);box-shadow:0 0 0 2px color-mix(in srgb,var(--acc) 25%,transparent)}
#ov-done{overflow-y:auto;justify-content:flex-start}#ov-done>:first-child{margin-top:auto}#ov-done>.acts{margin-bottom:auto}
#dn-mot{width:100%;max-width:330px;text-align:left}
.dn-wk{font-size:13px;color:var(--txt2);text-align:center;margin-top:16px}
.dn-blk{margin-top:14px;background:var(--surf);border:1px solid var(--line);border-radius:var(--r);padding:11px 13px}
.dn-blk h5{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--acc);margin-bottom:6px}
.dn-r{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;font-size:13px;padding:3px 0}.dn-r span{flex:1;min-width:0}.dn-r i{flex-basis:100%;font-style:normal;font-size:11px;color:var(--txt3)}
.dn-bdg{display:flex;flex-wrap:wrap;gap:8px}.dn-bdg span{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600}.dn-bdg em{font-style:normal;font-size:20px}
.mconf{position:fixed;inset:0;pointer-events:none;z-index:200;overflow:hidden}
.mconf i{position:absolute;top:-12px;width:8px;height:12px;border-radius:2px;animation:mfall linear forwards}
@keyframes mfall{to{transform:translate(var(--dx),105vh) rotate(var(--r));opacity:.7}}

.bfield select{max-width:62%;background:var(--surf);border:1px solid var(--line2);border-radius:9px;color:var(--txt);padding:9px;font:inherit}`;
  document.head.appendChild(st);
})();
