/* ─────────── COACH ADAPTATIF ───────────
   Plan personnel (objectif, jours, durée, terrain, niveau), découpé en blocs de 4 semaines :
   3 semaines de charge qui monte, 1 semaine allégée. Les exercices restent les mêmes dans un bloc
   pour mesurer les progrès, puis changent au bloc suivant. Le ressenti de chaque série et de chaque
   séance ajuste le volume et fait monter ou descendre les variantes. Les séances manquées ne se
   rattrapent pas : la semaine n'avance que si au moins la moitié des séances ont été faites. */
Object.assign(REFS, {
  moesgaard2022:{n:"Moesgaard et al., Sports Med, 2022", u:"https://pubmed.ncbi.nlm.nih.gov/35044672/"},
  bell2024:{n:"Bell et al., Sports Med Open, 2024", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC10948666"},
  helms2016:{n:"Helms et al., Strength Cond J, 2016", u:"https://ro.ecu.edu.au/ecuworkspost2013/2114"},
  foster2001:{n:"Foster et al., J Strength Cond Res, 2001", u:"https://pubmed.ncbi.nlm.nih.gov/11708692/"},
});
SCIENCE.push(
  {t:"Planifier par blocs, alléger régulièrement", d:"À volume égal, un entraînement périodisé fait davantage progresser la force maximale qu'un entraînement toujours identique ; pour le volume musculaire, aucune différence nette. Les pratiquants de force allègent en moyenne toutes les 5 à 6 semaines, pendant environ une semaine, surtout pour gérer la fatigue.",
   a:"Le coach découpe ton plan en blocs de 4 semaines : 3 semaines qui montent, puis une semaine allégée avec moins de répétitions et plus de marge.", r:['moesgaard2022','bell2024']},
  {t:"Ton ressenti est une mesure", d:"Noter l'effort d'une séance entière sur une échelle de 0 à 10 suit de près la charge mesurée au cardiofréquencemètre, quel que soit le sport. En musculation, estimer les répétitions qu'il te restait en réserve rend cette note plus précise.",
   a:"En fin de séance du coach, tu notes l'effort de 0 à 10. Séances jugées dures : le volume baisse. Faciles : il remonte, et les séries faciles font passer aux variantes plus dures.", r:['foster2001','helms2016']}
);

const CO_GOALS = {
  force:{n:'Force', ic:'🏋️', d:"Soulever ou maîtriser plus dur : séries courtes, repos longs, variantes exigeantes.", fmt:'series', f:.8, hard:1},
  muscle:{n:'Muscle', ic:'💪', d:"Prendre du muscle : séries proches de l'échec, environ 10 séries par groupe et par semaine.", fmt:'series', f:1, hard:0},
  forme:{n:'Forme & cardio', ic:'⚡', d:"Souffle, dépense et tonus : circuits avec du cardio à chaque séance.", fmt:'circuit', f:1, hard:0},
  sante:{n:'Santé', ic:'🌿', d:"Bouger régulièrement, sans se faire mal : corps entier, gainage et mobilité, volume modéré.", fmt:'circuit', f:.9, hard:-1},
};
/* Familles de séance : groupes travaillés, dans l'ordre. */
const CO_KIND = {
  full:{n:'Corps entier', c:['legs','push','pull','core','legs','push','pull','cardio','core']},
  up:{n:'Haut du corps', c:['push','pull','push','pull','core','push','pull','core','push']},
  low:{n:'Bas du corps & gainage', c:['legs','legs','core','legs','core','cardio','legs','core','legs']},
  cond:{n:'Cardio & gainage', c:['cardio','legs','push','cardio','core','legs','cardio','core','push']},
  push:{n:'Poussée', c:['push','push','core','push','legs','push','core','push','legs']},
  pull:{n:'Tirage', c:['pull','pull','core','pull','legs','pull','core','pull','legs']},
  legs:{n:'Jambes', c:['legs','legs','core','legs','legs','cardio','core','legs','legs']},
};
/* Répartition de la semaine selon le nombre de jours (fréquence 2 fois par groupe dès que possible). */
function coSplit(goal, n){
  if(goal === 'sante') return ['full','full','cond','full','cond','full'].slice(0, n);
  if(goal === 'forme') return {2:['full','full'], 3:['full','cond','full'], 4:['up','low','cond','full'], 5:['up','low','cond','full','cond'], 6:['up','low','cond','up','low','cond']}[n];
  return {2:['full','full'], 3:['full','full','full'], 4:['up','low','up','low'], 5:['up','low','full','up','low'], 6:['push','pull','legs','push','pull','legs']}[n];
}
/* Volume des 4 semaines d'un bloc ; la 4e est allégée (moins de répétitions, plus de réserve). */
const CO_WEEK = [1, 1.1, 1.2, .6];
const CO_WEEK_SANTE = [1, 1.05, 1.1, .8];
const DAY_FR = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const DAY_S = ['L','M','M','J','V','S','D'];
const coDay = ts => (new Date(ts).getDay() + 6) % 7;
const coMon = ts => { const d = new Date(ts); d.setHours(0,0,0,0); d.setDate(d.getDate() - coDay(d)); return d.getTime(); };
const coNextMon = m => { const d = new Date(m); d.setDate(d.getDate() + 7); return d.getTime(); };
const coRnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

let coRun = null;                 /* séance du coach en cours : {wk, k} */
let coForm = null;                /* brouillon du questionnaire */
const coSess = (c, a, b) => S.hist.filter(h => h.coach && h.d >= a && h.d < b && !h.early);

/* Fait avancer les semaines écoulées. Moins de la moitié des séances faites : la semaine est refaite.
   Deux semaines blanches de suite : retour au début du bloc. */
function coSync(){
  const c = S.coach; if(!c) return;
  const now = coMon(Date.now()), per = c.days.length;
  while(c.seen < now){
    const nx = coNextMon(c.seen), got = coSess(c, c.seen, nx).length;
    let need = Math.ceil(per / 2);
    if(c.seen === coMon(c.start)) need = Math.min(need, c.days.filter(d => d >= coDay(c.start)).length);
    if(got >= need){ c.wk++; c.blank = 0; c.msg = null; }
    else if(got === 0 && ++c.blank >= 2){ c.wk = Math.floor(c.wk / 4) * 4; c.blank = 0; c.msg = "Deux semaines sans séance : on reprend au début du bloc, sans rien forcer."; }
    else if(got < need) c.msg = `La semaine dernière : ${got} séance${got>1?'s':''} sur ${per}. On la refait plutôt que d'augmenter la charge.`;
    c.seen = nx;
  }
  save();
}
/* Note d'effort des dernières séances du coach (0 à 10) : au-dessus de 6,5 le volume baisse, en dessous il monte. */
function coAdj(){
  const r = S.hist.filter(h => h.coach && (h.rpe != null || h.early)).slice(0, 3).map(h => h.rpe != null ? h.rpe : 9);
  if(!r.length) return 1;
  const m = r.reduce((a, b) => a + b, 0) / r.length;
  return Math.min(1.15, Math.max(.75, 1 + .05 * (6.5 - m)));
}
/* Séance n° k de la semaine wk : exercices tirés au sort une fois par bloc, puis montés ou descendus selon le suivi. */
function coBuild(c, wk, k){
  const m0 = S.mode; S.mode = c.mode;
  try{ return coBuild0(c, wk, k); } finally { S.mode = m0; }
}
function coBuild0(c, wk, k){
  const g = CO_GOALS[c.goal], kind = coSplit(c.goal, c.days.length)[k % c.days.length], blk = Math.floor(wk / 4), wib = wk % 4;
  const L = LEVELS[S.level], rounds = L.rounds, perEx = rounds * (32 + (g.fmt === 'series' ? 85 : S.rest));
  const n = Math.max(3, Math.min(9, Math.floor((c.min * 60 - 8 * 34) / perEx)));
  const rnd = coRnd(blk * 7919 + k * 131 + c.seed), out = [], swaps = [];
  const cats = CO_KIND[kind].c.slice(0, n);
  const pick = cat => {
    let p = levelPool(cat).filter(e => !out.some(o => o.id === e.id));
    if(g.hard > 0){ const top = p.filter(e => e.niv >= L.max - 1); if(top.length >= 2) p = top; }
    if(g.hard < 0){ const lo = p.filter(e => e.niv <= Math.max(1, L.max - 1)); if(lo.length >= 2) p = lo; }
    return p.length ? p[Math.floor(rnd() * p.length)] : null;
  };
  for(const cat of cats){
    const e = pick(cat) || pick('core') || pick('legs');
    if(e) out.push(e);
  }
  /* Progression : deux séries faciles de suite, ou bien au-delà de l'objectif confirmé → variante plus dure.
     Deux séries « à fond » loin de l'objectif → variante plus facile. */
  const list = out.map(e => {
    const lg = (S.log[e.id] || []).slice(-2), m = x => x.r || x.s || 0;
    if(lg.length < 2 || wib === 3) return e;
    const ok = o => o && o.modes.includes(S.mode) && !avoided(o) && !out.some(x => x.id === o.id) && o.niv <= L.max + 1;
    const up = EX[e.dur], dn = EX[e.facile];
    if(ok(up) && (lg.every(x => x.e === 1) || lg.every(x => m(x) >= e.val[2] * 1.2))){ swaps.push(`${e.name} → ${up.name}`); return up; }
    if(ok(dn) && lg.every(x => x.e === 3 && m(x) < lvVal(e) * .6)){ swaps.push(`${e.name} → ${dn.name} (plus accessible)`); return dn; }
    return e;
  });
  const wf = (c.goal === 'sante' ? CO_WEEK_SANTE : CO_WEEK)[wib], adj = coAdj();
  const last = S.hist.find(h => h.coach), gap = last ? (Date.now() - last.d) / 864e5 : 0;
  const ret = gap > 10 ? .85 : 1;
  const factor = Math.round(wf * g.f * adj * ret * 100) / 100;
  const notes = [];
  if(wib === 3) notes.push("Semaine allégée : moins de répétitions, garde 3 ou 4 répétitions en réserve.");
  if(adj < .97) notes.push(`Dernières séances jugées dures : volume réduit de ${Math.round((1-adj)*100)} %.`);
  if(adj > 1.03) notes.push(`Dernières séances jugées faciles : volume +${Math.round((adj-1)*100)} %.`);
  if(ret < 1) notes.push(`${Math.round(gap)} jours sans séance du coach : reprise en douceur.`);
  if(swaps.length) notes.push('Progression : ' + swaps.join(', ') + '.');
  return {kind, list, factor, notes, fmt:g.fmt, wib, blk};
}
/* Position dans la semaine : séances faites cette semaine, jours prévus passés sans séance. */
function coWeek(c){
  const m = coMon(Date.now()), done = coSess(c, m, coNextMon(m)).length, today = coDay(Date.now());
  const from = m === coMon(c.start) ? coDay(c.start) : 0;
  const missed = Math.max(0, c.days.filter(d => d < today && d >= from).length - done);
  return {done, missed, today, from, per:c.days.length};
}

function renderCoach(){
  const box = $('#coach'); if(!box) return;
  if(!coStyled){ coStyled = true; const s = document.createElement('style'); s.textContent = CO_CSS; document.head.appendChild(s); }
  const c = S.coach;
  if(!c){
    box.innerHTML = `<button class="gencard cch-new" onclick="openCoach()">
      <span class="gi">🧭</span>
      <span style="flex:1"><h4>Mon coach</h4><p>Un plan fait pour toi : ton objectif, tes jours, ton temps, ton matériel. Il s'ajuste à chaque séance.</p></span>
      <span style="color:var(--txt3);font-size:18px">›</span></button>`;
    return;
  }
  coSync();
  const w = coWeek(c), g = CO_GOALS[c.goal], wib = c.wk % 4, blk = Math.floor(c.wk / 4) + 1;
  const left = w.done < w.per, nx = left ? coBuild(c, c.wk, w.done) : null;
  const dayBox = DAY_S.map((l, i) => {
    const plan = c.days.includes(i), slot = c.days.indexOf(i), cls = !plan ? '' : slot < w.done ? 'ok' : i < w.from ? '' : (i < w.today ? 'miss' : i === w.today ? 'now' : 'pl');
    return `<span class="cch-d ${cls}">${l}</span>`;
  }).join('');
  const nextDay = c.days.find(d => d >= w.today);
  const when = !left ? 'Semaine bouclée. Récupère, la suite arrive lundi.'
    : c.days.includes(w.today) ? "Séance prévue aujourd'hui."
    : nextDay != null ? `Prochaine séance prévue : ${DAY_FR[nextDay].toLowerCase()}. Tu peux aussi la faire maintenant.`
    : 'Jours prévus passés : fais-la quand tu peux.';
  const msgs = [c.msg, w.missed && left ? `${w.missed} séance${w.missed>1?'s':''} manquée${w.missed>1?'s':''} cette semaine : pas de rattrapage, on reprend le fil.` : null].filter(Boolean);
  box.innerHTML = `<div class="sec-head"><h2 class="sec">Mon coach</h2><button onclick="openCoach()">Modifier</button></div>
    <div class="cch">
      <span class="eyebrow">${g.ic} ${esc(g.n)} · bloc ${blk} · semaine ${wib+1}/4${wib===3?' · allégée':''}</span>
      <div class="cch-wk">${dayBox}</div>
      <div class="cch-bar">${[0,1,2,3].map(i => `<i class="${i<wib?'ok':i===wib?'now':''}${i===3?' dl':''}"></i>`).join('')}</div>
      <p class="cch-when">${esc(when)}</p>
      ${msgs.map(m => `<p class="cch-msg">${esc(m)}</p>`).join('')}
      ${nx ? `<h3>${esc(CO_KIND[nx.kind].n)}</h3>
        <p class="cch-ex">${nx.list.map(e => esc(e.name)).join(' · ')}</p>
        ${nx.notes.map(t => `<p class="cch-msg">${esc(t)}</p>`).join('')}
        <button class="btn btn-acc" onclick="coStart()">LANCER LA SÉANCE ${w.done+1}/${w.per}</button>`
      : `<button class="btn btn-gh btn-sm" onclick="coStart(true)">Séance bonus</button>`}
    </div>`;
}
function coStart(bonus){
  const c = S.coach; if(!c) return;
  const w = coWeek(c), k = bonus ? w.done % w.per : w.done, s = coBuild(c, c.wk, k);
  S.mode = c.mode; save();
  coRun = {wk:c.wk, k, bonus:!!bonus};
  curProg = {name:'MON COACH', ic:'🧭'}; curFormat = s.fmt;
  preview(s.list, `${CO_KIND[s.kind].n} · semaine ${s.wib+1}`, null, {factor:s.factor, note:s.notes.join(' ') || null});
}
/* Fin de séance (appelé par endWorkout) : marque la séance et demande la note d'effort. */
function coachEnd(entry, early){
  const row = $('#co-rpe'); if(row) row.remove();
  if(!coRun || !S.coach){ coRun = null; return; }
  entry.coach = 1; entry.cw = coRun.wk; if(coRun.bonus) entry.bonus = 1;
  save(); coRun = null;
  if(early) return;
  const el = document.createElement('div'); el.id = 'co-rpe'; el.style.cssText = 'width:100%;max-width:330px;margin-top:18px';
  el.innerHTML = `<div class="optlab" style="margin:0 0 8px">Effort de la séance, de 0 à 10</div>
    <div class="cch-rpe">${[[3,'Facile'],[5,'Modéré'],[7,'Dur'],[9,'Très dur'],[10,'Max']].map(([v,l]) => `<button class="opt" data-v="${v}" onclick="coRate(${v})"><b>${v}</b>${l}</button>`).join('')}</div>
    <p class="sub" style="font-size:11.5px;color:var(--txt3);margin-top:6px">Le coach ajuste le volume des prochaines séances.</p>`;
  $('#ov-done .acts').before(el);
}
function coRate(v){
  const h = S.hist.find(x => x.coach); if(!h) return;
  h.rpe = v; save();
  $$('#co-rpe .opt').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
}

/* ---- questionnaire ---- */
function openCoach(){
  const c = S.coach;
  coForm = c ? {goal:c.goal, days:c.days.slice(), min:c.min, mode:c.mode} : {goal:'muscle', days:[0,2,4], min:30, mode:S.mode};
  drawCoach(); openSheet();
}
function coTog(i){ const d = coForm.days; const j = d.indexOf(i); if(j >= 0){ if(d.length > 2) d.splice(j, 1); else toast('Au moins 2 jours'); } else if(d.length < 6) d.push(i); else toast('6 jours maximum : garde un jour de repos'); d.sort(); drawCoach(); }
function coVolume(f){
  const L = LEVELS[S.level], perEx = L.rounds * (32 + (CO_GOALS[f.goal].fmt === 'series' ? 85 : S.rest));
  const n = Math.max(3, Math.min(9, Math.floor((f.min * 60 - 8 * 34) / perEx))), v = {};
  coSplit(f.goal, f.days.length).forEach(k => CO_KIND[k].c.slice(0, n).forEach(cat => v[cat] = (v[cat]||0) + L.rounds));
  return {n, v};
}
function drawCoach(){
  const f = coForm, vol = coVolume(f), split = coSplit(f.goal, f.days.length);
  const opt = (on, js, lab) => `<button class="opt ${on?'on':''}" onclick="${js}">${lab}</button>`;
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>MON COACH</h3><p>Cinq réponses, un plan qui s'ajuste à chaque séance.</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
    <div class="optlab">1. Ton objectif</div>
    <div class="optrow" style="flex-wrap:wrap">${Object.entries(CO_GOALS).map(([k,g]) => opt(f.goal===k, `coForm.goal='${k}';drawCoach()`, `${g.ic} ${esc(g.n)}`)).join('')}</div>
    <p class="sub cch-hint">${esc(CO_GOALS[f.goal].d)}</p>
    <div class="optlab">2. Tes jours d'entraînement</div>
    <div class="optrow">${DAY_S.map((l,i) => opt(f.days.includes(i), `coTog(${i})`, l)).join('')}</div>
    <p class="sub cch-hint">${f.days.length} séances par semaine : ${split.map(k => CO_KIND[k].n.toLowerCase()).join(', ')}.</p>
    <div class="optlab">3. Temps par séance</div>
    <div class="optrow">${[20,30,45,60].map(m => opt(f.min===m, `coForm.min=${m};drawCoach()`, m + ' min')).join('')}</div>
    <div class="optlab">4. Ton matériel</div>
    <div class="optrow">${Object.entries(MODE_FR).map(([k,n]) => opt(f.mode===k, `coForm.mode='${k}';drawCoach()`, esc(n))).join('')}</div>
    <div class="optlab">5. Ton niveau</div>
    <div class="optrow">${LEVELS.map((l,i) => opt(S.level===i, `S.level=${i};save();drawCoach()`, esc(l.n))).join('')}</div>
    <p class="sub cch-hint">${esc(LEVELS[S.level].d)} <button class="lnk" style="background:none;border:0;color:var(--acc);padding:0;font-size:inherit" onclick="openLevelTest()">Faire le test</button></p>
    <div class="optlab">À ménager</div>
    <div class="optrow">${[['noSaut','Sans sauts'],['noPoignets','Poignets'],['noGenoux','Genoux']].map(([k,l]) => opt(S[k], `S.${k}=!S.${k};save();drawCoach()`, (S[k]?'✓ ':'') + l)).join('')}</div>
    <div class="scard"><span class="vl">TON PLAN</span>
      <p>${vol.n} exercices par séance, blocs de 4 semaines (3 qui montent, 1 allégée). Séries par semaine : ${Object.entries(vol.v).map(([k,n]) => `${CAT_FR[k].toLowerCase()} ${n}`).join(', ')}.</p></div>
    <button class="btn btn-acc" onclick="coSave()">${S.coach ? 'METTRE À JOUR MON PLAN' : 'CRÉER MON PLAN'}</button>
    ${S.coach ? `<button class="btn btn-gh btn-sm" style="margin-top:9px" id="co-stop">Arrêter le coach</button>` : ''}`;
  const b = $('#co-stop'); if(b) b.onclick = e => armConfirm(e.currentTarget, 'Arrêter — confirmer ?', () => { S.coach = null; save(); closeSheet(); renderHome(); toast('Coach arrêté'); });
}
function coSave(){
  const f = coForm, old = S.coach, now = Date.now();
  /* Même objectif et mêmes jours : on garde la progression. Sinon on repart au début d'un bloc. */
  const keep = old && old.goal === f.goal && old.days.length === f.days.length && old.mode === f.mode;
  S.coach = keep ? Object.assign(old, {days:f.days, min:f.min})
    : {goal:f.goal, days:f.days, min:f.min, mode:f.mode, start:now, seen:coMon(now), wk:0, blank:0, msg:null, seed:Math.floor(Math.random()*1e6)};
  S.mode = f.mode; save(); closeSheet(); renderHome();
  toast(keep ? 'Plan mis à jour' : 'Plan créé');
  const el = $('#coach'); if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
}
let coStyled = false;
const CO_CSS = `
.cch{background:var(--surf);border:1px solid var(--line);border-radius:var(--r2,18px);padding:16px}
.cch h3{font-size:19px;font-weight:800;margin:12px 0 4px}
.cch .btn{margin-top:12px}
.cch-wk{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin:12px 0 8px}
.cch-d{text-align:center;font-size:11px;font-weight:700;padding:7px 0;border-radius:8px;color:var(--txt3);background:transparent;border:1px dashed transparent}
.cch-d.pl{border-color:var(--line2);color:var(--txt2)}
.cch-d.now{border:1px solid var(--acc);color:var(--acc)}
.cch-d.ok{background:var(--acc);color:var(--acc-t)}
.cch-d.miss{border-color:var(--line2);color:var(--txt3);text-decoration:line-through}
.cch-bar{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.cch-bar i{height:4px;border-radius:2px;background:var(--line2)}
.cch-bar i.ok{background:var(--acc-d)}
.cch-bar i.now{background:var(--acc)}
.cch-bar i.dl:not(.now):not(.ok){background:repeating-linear-gradient(90deg,var(--line2) 0 4px,transparent 4px 7px)}
.cch-when{font-size:13px;color:var(--txt2);margin-top:10px}
.cch-msg{font-size:12px;color:var(--txt2);margin-top:7px;padding:8px 10px;border-radius:10px;background:color-mix(in srgb, var(--acc) 8%, transparent)}
.cch-ex{font-size:12.5px;color:var(--txt2);line-height:1.5}
.cch-hint{font-size:12px;color:var(--txt3);margin:-6px 0 14px}
.cch-rpe{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.cch-rpe .opt{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px;font-size:10px}
.cch-rpe .opt b{font-size:15px}
.cch-new{margin-top:11px}
`;
