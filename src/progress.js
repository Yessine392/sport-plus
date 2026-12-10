/* ─────────── PROGRESSION ───────────
   Bilan, tendance, courbes par exercice, records, mensurations, détail d'une séance.
   Tout est calculé à partir de S.hist (séances), S.log (séries notées) et S.body (mesures). */
const DAY = 864e5;
const PG = {per:7, musc:7, body:'w', allRecs:false};
const fmtN = (n, d=0) => (+n).toLocaleString('fr-FR', {maximumFractionDigits:d});
const fmtD = (ts, o={day:'numeric', month:'short'}) => new Date(ts).toLocaleDateString('fr-FR', o).replace('.', '');
const startOfDay = ts => new Date(ts).setHours(0,0,0,0);
const weekStart = ts => { const d = new Date(startOfDay(ts)); d.setDate(d.getDate() - (d.getDay()+6)%7); return d.getTime(); };

/* Comparaison de deux séries, dans le même ordre que bestOf : charge, puis répétitions, puis durée. */
const setKey = x => [x.kg != null ? 1 : 0, x.kg || 0, x.r ? 1 : 0, x.r || 0, x.s || 0];
function beats(x, b){ const a = setKey(x), c = setKey(b); for(let i=0;i<a.length;i++){ if(a[i] !== c[i]) return a[i] > c[i]; } return false; }
/* Séries qui ont battu le record de l'époque (la toute première n'en est pas un). */
function prEvents(L){
  const out = []; let best = null;
  [...L].sort((a,b)=>a.d-b.d).forEach(x => { if(!best){ best = x; return; } if(beats(x, best)){ out.push(x); best = x; } });
  return out;
}
const e1rm = x => x.kg ? x.kg * (1 + Math.min(x.r, 12) / 30) : 0;      /* formule d'Epley, peu fiable au-delà de 12 rép. */
const vol = x => x.kg ? x.kg * x.r : 0;

function periodSums(from, to){
  const H = S.hist.filter(x => x.d >= from && x.d < to);
  let sets = 0, reps = 0, kg = 0, secs = 0, prs = 0;
  Object.values(S.log).forEach(L => {
    L.forEach(x => { if(x.d >= from && x.d < to){ sets++; reps += x.r || 0; kg += vol(x); secs += x.s || 0; } });
    prs += prEvents(L).filter(x => x.d >= from && x.d < to).length;
  });
  return {n:H.length, m:H.reduce((s,x)=>s+x.m,0), sets, reps, kg, secs, prs};
}
/* Semaines (lundi → dimanche) d'affilée où l'objectif hebdomadaire est atteint. */
function goalStreak(){
  let w = weekStart(Date.now()), n = 0;
  const cnt = ws => S.hist.filter(x => x.d >= ws && x.d < ws + 7*DAY).length;
  if(cnt(w) < S.goal) w -= 7*DAY;
  while(cnt(w) >= S.goal){ n++; w -= 7*DAY; }
  return n;
}

/* ── Graphiques SVG (une seule série : pas de légende, valeur au toucher) ── */
const CH = {};
function lineChart(id, pts, fmt){
  if(!pts.length) return `<p class="mnote">Pas encore de données.</p>`;
  const W = 340, H = 150, L = 6, R = 6, T = 14, B = 22;
  const ys = pts.map(p=>p.y), lo0 = Math.min(...ys), hi0 = Math.max(...ys), pad = (hi0 - lo0) * .15 || Math.max(1, hi0 * .1);
  const lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const x0 = pts[0].x, x1 = pts[pts.length-1].x;
  const X = x => pts.length === 1 ? W/2 : L + (x - x0) / (x1 - x0 || 1) * (W - L - R);
  const Y = y => T + (1 - (y - lo) / (hi - lo || 1)) * (H - T - B);
  const P = pts.map(p => [X(p.x), Y(p.y)]);
  const line = P.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const area = pts.length > 1 ? `<path d="${line} L${P[P.length-1][0].toFixed(1)} ${H-B} L${P[0][0].toFixed(1)} ${H-B}Z" class="ch-area"/>` : '';
  const grid = [0, .5, 1].map(f => { const y = T + f*(H-T-B); return `<line x1="0" x2="${W}" y1="${y}" y2="${y}" class="ch-grid"/>`; }).join('');
  const last = P.length - 1;
  CH[id] = {pts, fmt, xs:P.map(p=>p[0]/W)};
  return `<div class="chart" id="${id}">
    <div class="chtip" id="${id}-tip">${tipText(pts[last], fmt)}</div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Évolution">
      ${grid}${area}<path d="${line}" class="ch-line"/>
      ${P.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i===last?4.5:3}" class="ch-dot${i===last?' on':''}${pts.length>16?' few':''}" data-i="${i}"/>`).join('')}
      <rect x="0" y="0" width="${W}" height="${H}" class="ch-hit" onclick="chartPick(event,'${id}')" onpointermove="chartPick(event,'${id}')"/>
    </svg>
    <div class="chx"><span>${fmtD(x0)}</span><span>${fmt(hi0)} max</span><span>${pts.length > 1 ? fmtD(x1) : ''}</span></div>
  </div>`;
}
const tipText = (p, fmt) => `<b>${fmt(p.y)}</b> · ${fmtD(p.x, {weekday:'short', day:'numeric', month:'short'})}${p.lab ? ' · ' + esc(p.lab) : ''}`;
function chartPick(ev, id){
  const c = CH[id], r = ev.currentTarget.ownerSVGElement.getBoundingClientRect(), f = (ev.clientX - r.left) / r.width;
  let i = 0; c.xs.forEach((x,k) => { if(Math.abs(x - f) < Math.abs(c.xs[i] - f)) i = k; });
  if(c.cur !== i){ c.cur = i; chartTip(id, i); }
}
function chartTip(id, i){
  const c = CH[id]; if(!c) return;
  $('#'+id+'-tip').innerHTML = tipText(c.pts[i], c.fmt);
  $$('#'+id+' .ch-dot').forEach(d => { const on = +d.dataset.i === i; d.classList.toggle('on', on); d.setAttribute('r', on ? 4.5 : 3); });
}

/* ── Bilan sur 7 ou 30 jours, comparé à la période précédente ── */
function renderBilan(){
  const per = PG.per, now = Date.now(), cur = periodSums(now - per*DAY, now + 1), prev = periodSums(now - 2*per*DAY, now - per*DAY);
  const delta = (a, b) => !b ? (a ? '<em class="up">nouveau</em>' : '<em>—</em>')
    : a === b ? '<em>=</em>' : `<em class="${a > b ? 'up' : 'dn'}">${a > b ? '▲' : '▼'} ${Math.abs(Math.round((a-b)/b*100))} %</em>`;
  const tiles = [
    ['Séances', cur.n, prev.n, fmtN(cur.n)],
    ['Minutes', cur.m, prev.m, fmtN(cur.m)],
    ['Séries notées', cur.sets, prev.sets, fmtN(cur.sets)],
    cur.kg || prev.kg ? ['Charge soulevée', cur.kg, prev.kg, fmtN(cur.kg) + ' kg'] : ['Répétitions', cur.reps, prev.reps, fmtN(cur.reps)],
  ];
  const gs = goalStreak();
  $('#bilan').innerHTML = `<div class="pseg">${[7,30].map(p=>`<button class="opt ${per===p?'on':''}" onclick="PG.per=${p};renderBilan()">${p === 7 ? '7 jours' : '30 jours'}</button>`).join('')}</div>
    <div class="statgrid bil">${tiles.map(t=>`<div class="stat"><b>${t[3]}</b><i>${t[0]}</i>${delta(t[1], t[2])}</div>`).join('')}</div>
    <p class="mnote">Comparé aux ${per} jours précédents.
      ${cur.prs ? `🏆 ${cur.prs} record${cur.prs>1?'s':''} battu${cur.prs>1?'s':''}.` : ''}
      ${gs ? `Objectif de ${S.goal} séances tenu ${gs} semaine${gs>1?'s':''} d'affilée.` : `Objectif : ${S.goal} séances par semaine.`}</p>`;
}

/* ── Séances par semaine sur 12 semaines, avec le trait de l'objectif ── */
function renderTrend(){
  const w0 = weekStart(Date.now()) - 11*7*DAY, W = [];
  for(let i=0;i<12;i++){ const a = w0 + i*7*DAY, H = S.hist.filter(x => x.d >= a && x.d < a + 7*DAY); W.push({a, n:H.length, m:H.reduce((s,x)=>s+x.m,0)}); }
  const max = Math.max(S.goal + 1, ...W.map(w=>w.n)), Wd = 340, Hd = 120, B = 18, bw = Wd/12;
  const Y = n => (Hd - B) * (1 - n/max);
  CH.trend = {W};
  $('#trend').innerHTML = `<div class="chart" id="trend">
    <div class="chtip" id="trend-tip">${trendTip(W[11])}</div>
    <svg viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="none" role="img" aria-label="Séances par semaine">
      <line x1="0" x2="${Wd}" y1="${Hd-B}" y2="${Hd-B}" class="ch-grid"/>
      ${W.map((w,i)=>`<rect x="${(i*bw+4).toFixed(1)}" y="${Y(w.n).toFixed(1)}" width="${(bw-8).toFixed(1)}" height="${(Hd-B-Y(w.n)).toFixed(1)}" rx="4" class="tb ${w.n>=S.goal?'ok':''}${i===11?' on':''}" data-i="${i}"/>`).join('')}
      <line x1="0" x2="${Wd}" y1="${Y(S.goal).toFixed(1)}" y2="${Y(S.goal).toFixed(1)}" class="ch-goal"/>
      ${W.map((w,i)=>`<rect x="${(i*bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${Hd}" class="ch-hit" onclick="trendTip(${i})"/>`).join('')}
    </svg>
    <div class="chx"><span>${fmtD(W[0].a)}</span><span>pointillés : objectif ${S.goal}/sem.</span><span>cette sem.</span></div>
  </div>`;
}
function trendTip(w){
  if(typeof w === 'number'){ $$('#trend .tb').forEach(r => r.classList.toggle('on', +r.dataset.i === w)); w = CH.trend.W[w]; $('#trend-tip').innerHTML = trendTip(w); return; }
  return `<b>${w.n} séance${w.n>1?'s':''}</b> · ${w.m} min · semaine du ${fmtD(w.a)}`;
}

/* ── Records : tous les exercices notés, chacun ouvre sa courbe ── */
function renderRecords(){
  const rows = Object.entries(S.log).filter(([id,L])=>EX[id] && L.length)
    .sort((a,b)=>b[1][b[1].length-1].d - a[1][a[1].length-1].d);
  const shown = PG.allRecs ? rows : rows.slice(0, 8);
  $('#recs').innerHTML = rows.length ? shown.map(([id,L])=>{
      const prs = prEvents(L), recent = prs.length && prs[prs.length-1].d > Date.now() - 7*DAY;
      return `<button class="hrow hbtn" onclick="openProgress('${id}')">
      <div class="hb"><h4>${esc(EX[id].name)}${recent ? ' <span class="newpr">record</span>' : ''}</h4><p>Dernière fois : ${fmtSet(L[L.length-1])} · ${L.length} série${L.length>1?'s':''}</p></div>
      <div class="hv">${fmtSet(bestOf(L))}</div><span class="hgo">›</span></button>`; }).join('')
      + (rows.length > 8 ? `<button class="lnk morebtn" onclick="PG.allRecs=!PG.allRecs;renderRecords()">${PG.allRecs ? 'Voir moins' : `Voir les ${rows.length} exercices`}</button>` : '')
    : `<p class="empty">Tes records apparaîtront ici dès la première séance.</p>`;
}

/* ── Courbe d'un exercice ── */
let pgId = null, pgMet = 0;
function openProgress(id, met){
  const e = EX[id], L = (S.log[id] || []).slice().sort((a,b)=>a.d-b.d); if(!e) return;
  if(id !== pgId){ pgId = id; pgMet = 0; } if(met != null) pgMet = met;
  const loaded = L.some(x => x.kg != null), timed = !loaded && !L.some(x => x.r);
  const mets = loaded ? [['1RM estimé', x=>e1rm(x), 'max', v=>fmtN(v,1)+' kg'], ['Charge max', x=>x.kg||0, 'max', v=>fmtN(v,1)+' kg'], ['Volume', vol, 'sum', v=>fmtN(v)+' kg']]
    : timed ? [['Meilleur temps', x=>x.s||0, 'max', v=>v+' s'], ['Temps total', x=>x.s||0, 'sum', v=>fmtN(v)+' s']]
    : [['Meilleure série', x=>x.r||0, 'max', v=>v+' rép.'], ['Total rép.', x=>x.r||0, 'sum', v=>fmtN(v)+' rép.']];
  const m = mets[Math.min(pgMet, mets.length-1)];
  const days = {}; L.forEach(x => (days[startOfDay(x.d)] = days[startOfDay(x.d)] || []).push(x));
  const pts = Object.entries(days).map(([d, X]) => {
    const v = X.map(m[1]); return {x:+d, y: m[2] === 'max' ? Math.max(...v) : v.reduce((a,b)=>a+b,0), lab: X.length + ' série' + (X.length>1?'s':'')};
  }).filter(p => p.y > 0);
  const best = bestOf(L), prs = prEvents(L), oneRM = loaded ? Math.max(...L.map(e1rm)) : 0;
  const first = pts.length > 1 ? pts[0].y : 0, gain = first ? Math.round((pts[pts.length-1].y - first) / first * 100) : null;
  const recent = Object.entries(days).sort((a,b)=>b[0]-a[0]).slice(0, 6);
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head">
      <div><h3>${esc(e.name.toUpperCase())}</h3><p>Ta progression · ${esc(e.muscles)}</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button>
    </div>
    ${L.length ? `<div class="kv">
      <div class="kvi"><i>Record</i><b style="color:var(--acc)">${fmtSet(best)}</b></div>
      ${loaded ? `<div class="kvi"><i>1RM estimé</i><b>${fmtN(oneRM,1)} kg</b></div>` : ''}
      <div class="kvi"><i>Séances</i><b>${Object.keys(days).length}</b></div>
      ${gain != null ? `<div class="kvi"><i>Depuis le début</i><b>${gain >= 0 ? '+' : ''}${gain} %</b></div>` : ''}
    </div>
    <div class="pseg">${mets.map((x,i)=>`<button class="opt ${m===x?'on':''}" onclick="openProgress('${id}',${i})">${x[0]}</button>`).join('')}</div>
    ${lineChart('pgc', pts, m[3])}
    ${m[2] === 'sum' ? '<p class="mnote">Somme de toutes les séries du jour.</p>' : loaded && pgMet === 0 ? '<p class="mnote">Charge maximale estimée pour une seule répétition (formule d\'Epley). C\'est un repère de progression, pas un objectif à tester.</p>' : ''}
    ${prs.length ? `<div class="sec-head"><h2 class="sec">Records battus</h2><span class="eyebrow mut">${prs.length}</span></div>
      <div class="prlist">${prs.slice().reverse().slice(0, 8).map(x=>`<div><span>${fmtD(x.d, {day:'numeric', month:'short', year:'2-digit'})}</span><b>${fmtSet(x)}</b></div>`).join('')}</div>` : ''}
    <div class="sec-head"><h2 class="sec">Dernières séances</h2></div>
    <div class="prlist">${recent.map(([d,X])=>`<div><span>${fmtD(+d, {weekday:'short', day:'numeric', month:'short'})}</span><b>${X.map(fmtSet).join(' · ')}</b></div>`).join('')}</div>`
    : `<p class="empty">Aucune série notée pour cet exercice.<br>Fais-le dans une séance pour voir ta courbe.</p>`}
    <div class="row2" style="margin-top:18px"><button class="btn btn-gh btn-sm" onclick="showDetail('${id}')">Fiche de l'exercice</button>
    <button class="btn btn-gh btn-sm" onclick="closeSheet()">Fermer</button></div>`;
  openSheet();
}

/* ── Détail d'une séance de l'historique : les séries notées pendant sa durée ── */
function openSession(i){
  const x = S.hist[i]; if(!x) return;
  const from = x.d - (x.m + 2) * 60000, sets = {};
  Object.entries(S.log).forEach(([id, L]) => L.forEach(y => { if(y.d >= from && y.d <= x.d + 1000) (sets[id] = sets[id] || []).push(y); }));
  const ids = [...new Set([...(x.ids || []), ...Object.keys(sets)])].filter(id => EX[id]);
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head">
      <div><h3>${esc(x.name.toUpperCase())}</h3><p>${fmtD(x.d, {weekday:'long', day:'numeric', month:'long', year:'numeric'})} · ${x.m} min${x.v ? ' · ' + esc(x.v) : ''}${x.early ? ' · arrêtée' : ''}</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button>
    </div>
    <div class="kv"><div class="kvi"><i>Exercices</i><b>${x.ex}</b></div><div class="kvi"><i>Durée</i><b>${x.m} min</b></div><div class="kvi"><i>Terrain</i><b>${MODE_FR[x.mode] || '—'}</b></div></div>
    ${ids.length ? `<div class="hist">${ids.map(id=>`<button class="hrow hbtn" onclick="openProgress('${id}')"><div class="hb"><h4>${esc(EX[id].name)}</h4>
      <p>${sets[id] ? sets[id].map(fmtSet).join(' · ') : 'Pas de série notée'}</p></div><span class="hgo">›</span></button>`).join('')}</div>`
      : `<p class="empty">Le détail des exercices n'était pas encore enregistré pour cette séance.</p>`}
    <div class="row2" style="margin-top:18px">${x.ids && x.ids.length >= 3 ? `<button class="btn btn-gh btn-sm" onclick="closeSheet();redo(${i})">↻ Refaire</button>` : ''}
    <button class="btn btn-gh btn-sm" onclick="closeSheet()">Fermer</button></div>`;
  openSheet();
}

/* ── Mensurations ── */
const BODY_F = [
  {k:'w', n:'Poids', u:'kg'}, {k:'tt', n:'Tour de taille', s:'Taille', u:'cm'}, {k:'mg', n:'Masse grasse', s:'MG', u:'%'},
  {k:'po', n:'Poitrine', u:'cm'}, {k:'br', n:'Bras', u:'cm'}, {k:'cu', n:'Cuisse', u:'cm'}, {k:'ha', n:'Hanches', u:'cm'},
];
const bodyLast = k => { for(let i=S.body.length-1;i>=0;i--) if(S.body[i][k] != null) return S.body[i]; return null; };
function renderBody(){
  const has = BODY_F.filter(f => S.body.some(b => b[f.k] != null));
  if(!has.length){
    $('#bodym').innerHTML = `<p class="mnote">Note ton poids ou ton tour de taille de temps en temps (même heure, même conditions) pour suivre l'évolution sur la durée.</p>
      <button class="btn btn-gh btn-sm" style="margin-top:10px" onclick="openBodyForm()">＋ Ajouter une mesure</button>`;
    return;
  }
  if(!has.some(f => f.k === PG.body)) PG.body = has[0].k;
  const f = BODY_F.find(x => x.k === PG.body), B = S.body.filter(b => b[f.k] != null);
  const last = B[B.length-1], old = B.filter(b => b.d <= last.d - 28*DAY).pop() || B[0];
  const d = last[f.k] - old[f.k], fu = v => fmtN(v, 1) + ' ' + f.u;
  $('#bodym').innerHTML = `<div class="pseg">${has.map(x=>`<button class="opt ${x===f?'on':''}" onclick="PG.body='${x.k}';renderBody()">${x.n}</button>`).join('')}</div>
    <div class="kv"><div class="kvi"><i>Dernière mesure</i><b>${fu(last[f.k])}</b></div>
      ${old !== last ? `<div class="kvi"><i>Depuis le ${fmtD(old.d)}</i><b>${d > 0 ? '+' : d < 0 ? '−' : ''}${fmtN(Math.abs(d), 1)} ${f.u}</b></div>` : ''}</div>
    ${lineChart('bodyc', B.map(b => ({x:b.d, y:b[f.k]})), fu)}
    <button class="btn btn-gh btn-sm" style="margin-top:12px" onclick="openBodyForm()">＋ Ajouter une mesure</button>`;
}
function openBodyForm(){
  const today = new Date(), iso = new Date(today - today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head">
      <div><h3>MENSURATIONS</h3><p>Remplis seulement ce que tu mesures. Le matin, à jeun, donne les chiffres les plus stables.</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button>
    </div>
    <label class="bfield"><span>Date</span><input type="date" id="bf-d" value="${iso}" max="${iso}"></label>
    ${BODY_F.map(f => { const l = bodyLast(f.k); return `<label class="bfield"><span>${f.n}</span>
      <input type="text" inputmode="decimal" autocomplete="off" id="bf-${f.k}" placeholder="${l ? fmtN(l[f.k],1) : '—'}"><i>${f.u}</i></label>`; }).join('')}
    <button class="btn btn-acc" style="margin-top:16px" onclick="saveBody()">Enregistrer</button>
    ${S.body.length ? `<div class="sec-head"><h2 class="sec">Mesures notées</h2></div>
      <div class="prlist">${S.body.slice().reverse().slice(0, 12).map(b=>`<div><span>${fmtD(b.d, {day:'numeric', month:'short', year:'2-digit'})}</span>
        <b>${BODY_F.filter(f=>b[f.k]!=null).map(f=>`${f.s || f.n} ${fmtN(b[f.k],1)} ${f.u}`).join(' · ')}</b>
        <button class="lnk" onclick="armConfirm(this,'Supprimer ?',()=>delBody(${b.d}))">Effacer</button></div>`).join('')}</div>` : ''}`;
  openSheet();
}
function saveBody(){
  const ds = $('#bf-d').value, d = ds ? new Date(ds + 'T12:00').getTime() : Date.now(), x = {d};
  BODY_F.forEach(f => { const v = parseFloat(String($('#bf-'+f.k).value).replace(',', '.')); if(v > 0 && v < 1000) x[f.k] = Math.round(v*10)/10; });
  if(Object.keys(x).length < 2){ toast('Indique au moins une mesure'); return; }
  const same = S.body.find(b => startOfDay(b.d) === startOfDay(d));
  if(same) Object.assign(same, x); else S.body.push(x);
  S.body.sort((a,b)=>a.d-b.d); save();
  closeSheet(); renderBody(); toast('Mesure enregistrée');
}
function delBody(d){ S.body = S.body.filter(b => b.d !== d); save(); renderBody(); openBodyForm(); }

function renderProgress(){ renderBilan(); renderTrend(); renderBody(); }
