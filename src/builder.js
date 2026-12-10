/* ─────────── MES PROGRAMMES : éditeur, filtres matériel / muscle, partage par lien ─────────── */
/* S.myp : [{id, name, fmt:'series'|'circuit', tours, warm, cool, items:[{id, s:séries, v:reps ou secondes, r:repos après}]}] */

/* Matériel déduit du nom, de l'id et des consignes : aucun champ à ajouter aux JSON. */
const EQ_FR = {none:'Sans matériel', fixe:'Barre fixe', para:'Barres parallèles', ann:'Anneaux · sangles', halt:'Haltères', kb:'Kettlebell', barre:'Barre chargée', elast:'Élastique', banc:'Banc · chaise · box'};
function eqOf(e){
  if(e._eq) return e._eq;
  const id = e.id, t = norm(e.name + ' ' + (e.steps || []).join(' ')), g = e.modes === 'g', q = [];
  const ann = /anneau|pompes_suspendues|rowing_suspendu|fallout_suspendu/.test(id);
  const fixe = !ann && /traction|suspen|muscle_up|front_lever|gorilla|hanging|essuie/.test(id);
  const para = /dips|parallele|genoux_barres/.test(id) && !/banc|anneau/.test(id);
  const halt = (g && /haltere/.test(t)) || /haltere|marche_fermier/.test(id), kb = /kettlebell/.test(t) || /(^|_)kb(_|$)/.test(id);
  if(ann) q.push('ann'); if(fixe) q.push('fixe'); if(para) q.push('para'); if(halt) q.push('halt'); if(kb) q.push('kb');
  if(/elastique/.test(t) && (g || /elastique/.test(id))) q.push('elast');
  if(g && /\bbarre\b/.test(t) && !halt && !kb && !fixe && !para) q.push('barre');
  if(/banc|chaise|box(?!e|ing)|bench|step|caisse/.test(id)) q.push('banc');
  if(e.modes.includes('h') && q.every(k => k === 'banc')) q.unshift('none');
  return (e._eq = q);
}
const MU_FR = [['Pectoraux',/pec/i],['Épaules',/[ée]paule|delto|coiffe/i],['Dos',/dos|dorsa|trap[eè]ze|rhombo|omoplate|lombaire/i],['Biceps',/biceps|brachial|avant-bras|grip/i],['Triceps',/triceps/i],
  ['Abdos',/abdo|gainage|oblique/i],['Fessiers',/fessier|hanche|abducteur/i],['Quadriceps',/quadri|jambes/i],['Ischios',/ischio|post[ée]rieure/i],['Mollets',/mollet/i],['Adducteurs',/adducteur/i],['Cardio',/cardio|explosiv|full body|tout le corps|endurance/i]];
const muOk = (e, m) => { const r = MU_FR.find(x => x[0] === m); return !r || r[1].test(e.muscles); };
function eqMuOk(e, eq, mu){ return (eq === 'all' || eqOf(e).includes(eq)) && (mu === 'all' || muOk(e, mu)); }
function eqMuChips(kind, cur, fn){
  const list = kind === 'eq' ? [['all','Tout matériel'], ...Object.entries(EQ_FR)] : [['all','Tous les muscles'], ...MU_FR.map(m => [m[0], m[0]])];
  return list.map(([k, n]) => `<button class="chip ${cur===k?'on':''}" onclick="${fn}('${k}')">${esc(n)}</button>`).join('');
}
function libEqSet(k){ libEq = k; renderLib(); }
function libMuSet(k){ libMu = k; renderLib(); }

/* ---- programmes ---- */
let myEd = null, myView = 'edit', myPk = {q:'', cat:'all', eq:'all', mu:'all', fav:false}, myStyled = false;
const myGet = id => S.myp.find(p => p.id === id);
const myDef = (e, fmt) => ({id:e.id, s:LEVELS[S.level].rounds, v:lvVal(e), r:fmt === 'series' ? restBase(e) : S.rest});
const myWork = (e, v) => e.type === 'time' ? v : v * 3.5;
function myMins(p){
  let t = 0;
  p.items.forEach(it => { const e = EX[it.id]; if(!e) return; t += p.fmt === 'series' ? it.s * (myWork(e, it.v) + it.r) : myWork(e, it.v) + it.r; });
  if(p.fmt !== 'series') t *= p.tours;
  t += ((p.warm ? 4 : 0) + (p.cool ? 4 : 0)) * 34;
  return Math.max(1, Math.round(t / 60));
}
const mySets = p => p.fmt === 'series' ? p.items.reduce((s, it) => s + it.s, 0) : p.items.length * p.tours;
const myFmtLab = p => p.fmt === 'series' ? 'Séries' : `Circuit · ${p.tours} tour${p.tours > 1 ? 's' : ''}`;
function myNew(base){
  const p = Object.assign({id:'u' + Date.now().toString(36), name:'MON PROGRAMME ' + (S.myp.length + 1), fmt:'series', tours:LEVELS[S.level].rounds, warm:!!S.warmup, cool:!!S.cooldown, items:[]}, base || {});
  p.name = String(p.name).slice(0, 40);
  return p;
}
function mySave(){ if(!myEd || !myEd.items.length) return; const i = S.myp.findIndex(p => p.id === myEd.id); if(i >= 0) S.myp[i] = myEd; else S.myp.unshift(myEd); save(); renderMyp(); }

function renderMyp(){
  const box = $('#myp'); if(!box) return;
  myCss();
  const add = `<button class="gencard" onclick="mypOpen()"><span class="gi">＋</span>
    <span style="flex:1"><h4>Créer mon programme</h4><p>Tes exercices, tes séries, tes repos. Tu peux aussi copier un programme : ouvre-le puis « Copier et modifier ».</p></span>
    <span style="color:var(--txt3);font-size:18px">›</span></button>`;
  if(!S.myp.length){ box.innerHTML = `<div style="margin-top:11px">${add}</div>`; return; }
  box.innerHTML = `<div class="sec-head"><h2 class="sec">Mes programmes</h2><span class="eyebrow mut">${S.myp.length}</span></div>
    ${S.myp.map(p => { const c = p.items.map(it => EX[it.id]).find(e => e && e.img.length);
      return `<div class="mypc"><button class="mypm" onclick="mypOpen('${p.id}')">
        ${c ? imgTag(c.img[0]) : '<span class="ph">✎</span>'}
        <span class="eb"><h4>${esc(p.name)}</h4><span class="mu">${p.items.length} exos · ≈ ${myMins(p)} min · ${esc(myFmtLab(p))}</span></span></button>
        <button class="mypgo" onclick="mypStart('${p.id}')" aria-label="Démarrer ${esc(p.name)}">▶</button></div>`; }).join('')}
    ${add}`;
}

function mypOpen(id){
  const p = id && myGet(id);
  myEd = p ? JSON.parse(JSON.stringify(p)) : myNew();
  myView = p ? 'edit' : 'pick';
  myDraw(); openSheet();
}
function myDraw(){ myCss(); if(myView === 'pick') myDrawPick(); else myDrawEdit(); }

function myRow(it, i, p){
  const e = EX[it.id], tm = e.type === 'time';
  const st = (k, v, lab) => `<span class="myst"><button onclick="mySet(${i},'${k}',-1)" aria-label="Moins">−</button><b id="my-${k}${i}">${v}</b><i>${lab}</i><button onclick="mySet(${i},'${k}',1)" aria-label="Plus">+</button></span>`;
  return `<div class="myrow" data-i="${i}">
    <button class="myh" onpointerdown="myDrag(event,${i})" onkeydown="myKey(event,${i})" aria-label="Déplacer ${esc(e.name)} (flèches haut et bas)">⠿</button>
    ${(e.img.length || e.gv) ? imgTag(e.img[0] || e.gv) : `<span class="ph">${catIcon(e.cat)}</span>`}
    <span class="eb"><h4>${esc(e.name)}</h4>
      <span class="mysteps">${p.fmt === 'series' ? st('s', it.s, 'séries') : ''}${st('v', it.v, tm ? 's' : 'reps')}${st('r', it.r, 's repos')}</span></span>
    <button class="pvx" onclick="myDel(${i})" aria-label="Retirer ${esc(e.name)}">✕</button>
  </div>`;
}
function myDrawEdit(){
  const p = myEd, saved = !!myGet(p.id);
  p.items = p.items.filter(it => EX[it.id]);
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>${saved ? 'MON PROGRAMME' : 'NOUVEAU PROGRAMME'}</h3><p>${p.items.length ? 'Enregistré automatiquement' : 'Ajoute au moins un exercice'}</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
    <input class="myname" id="myname" maxlength="40" value="${esc(p.name)}" aria-label="Nom du programme" oninput="myEd.name=this.value.trim()||'MON PROGRAMME';mySave()">
    <div class="kv" id="mykv"></div>
    <div class="optlab">Format</div>
    <div class="optrow">
      <button class="opt ${p.fmt==='series'?'on':''}" onclick="myFmt('series')">Séries</button>
      <button class="opt ${p.fmt==='circuit'?'on':''}" onclick="myFmt('circuit')">Circuit</button>
      ${p.fmt==='circuit' ? `<span class="myst big"><button onclick="myTours(-1)" aria-label="Un tour de moins">−</button><b id="mytours">${p.tours}</b><i>tours</i><button onclick="myTours(1)" aria-label="Un tour de plus">+</button></span>` : ''}
    </div>
    <p class="sub" style="font-size:12px;color:var(--txt3);margin:-6px 0 14px">${p.fmt==='series' ? "Toutes les séries d'un exercice, puis le suivant. Le repos suit chaque série." : 'Tous les exercices à la suite, puis on recommence. Le repos suit chaque exercice.'}</p>
    <div class="optlab">Exercices · glisse ⠿ pour réordonner</div>
    <div class="exlist" id="mylist">${p.items.map((it, i) => myRow(it, i, p)).join('')}</div>
    <button class="btn btn-gh btn-sm" style="width:100%;margin:10px 0 16px" onclick="myView='pick';myDraw()">＋ Ajouter des exercices</button>
    <div class="optlab">Avant et après</div>
    <div class="optrow">
      <button class="opt ${p.warm?'on':''}" onclick="myEd.warm=!myEd.warm;mySave();myDraw()">${p.warm?'✓':'＋'} Échauffement</button>
      <button class="opt ${p.cool?'on':''}" onclick="myEd.cool=!myEd.cool;mySave();myDraw()">${p.cool?'✓':'＋'} Étirements</button>
    </div>
    <div id="myshare"></div>
    <button class="btn btn-acc" ${p.items.length ? '' : 'disabled'} onclick="mypStartObj(myEd)">DÉMARRER</button>
    ${p.items.length ? `<div class="row2" style="margin-top:9px">
      <button class="btn btn-gh btn-sm" onclick="mypShare(myEd)">🔗 Partager</button>
      ${saved ? `<button class="btn btn-gh btn-sm" onclick="myDup()">Dupliquer</button>
      <button class="btn btn-gh btn-sm" id="mydel">Supprimer</button>` : ''}</div>` : ''}`;
  const d = $('#mydel'); if(d) d.onclick = ev => armConfirm(ev.currentTarget, 'Confirmer ?', () => { S.myp = S.myp.filter(x => x.id !== myEd.id); save(); renderMyp(); closeSheet(); toast('Programme supprimé'); });
  myKv();
}
function myKv(){ const p = myEd, k = $('#mykv'); if(k) k.innerHTML = `<div class="kvi"><i>Durée</i><b>≈ ${myMins(p)} min</b></div><div class="kvi"><i>Exercices</i><b>${p.items.length}</b></div><div class="kvi"><i>Séries</i><b>${mySets(p)}</b></div>`; }
function mySet(i, k, d){
  const it = myEd.items[i], e = EX[it.id];
  if(k === 's') it.s = Math.min(10, Math.max(1, it.s + d));
  if(k === 'v') it.v = e.type === 'time' ? Math.min(600, Math.max(5, it.v + d * 5)) : Math.min(100, Math.max(1, it.v + d));
  if(k === 'r') it.r = Math.min(300, Math.max(0, it.r + d * 15));
  const b = $('#my-' + k + i); if(b) b.textContent = it[k];
  mySave(); myKv();
}
function myTours(d){ myEd.tours = Math.min(8, Math.max(1, myEd.tours + d)); $('#mytours').textContent = myEd.tours; mySave(); myKv(); }
function myFmt(f){
  if(myEd.fmt === f) return;
  myEd.fmt = f; myEd.items.forEach(it => { const e = EX[it.id]; if(e) it.r = f === 'series' ? Math.max(it.r, restBase(e)) : S.rest; });
  mySave(); myDraw();
}
function myDel(i){ myEd.items.splice(i, 1); if(myEd.items.length) mySave(); else { S.myp = S.myp.filter(x => x.id !== myEd.id); save(); renderMyp(); } myDraw(); }
function myMove(i, j){ const a = myEd.items; if(j < 0 || j >= a.length || i === j) return; a.splice(j, 0, a.splice(i, 1)[0]); mySave(); myDraw(); }
function myKey(ev, i){
  const d = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if(!d) return;
  ev.preventDefault(); myMove(i, i + d); const h = $$('#mylist .myh')[i + d]; if(h) h.focus();
}
function myDup(){ const c = JSON.parse(JSON.stringify(myEd)); c.id = 'u' + Date.now().toString(36); c.name = (myEd.name + ' (copie)').slice(0, 40); myEd = c; mySave(); myDraw(); toast('Copie créée'); }

/* glisser-déposer au doigt ou à la souris, par la poignée ⠿ */
function myDrag(ev, i){
  if(ev.button > 0) return;
  ev.preventDefault();
  const h = ev.currentTarget, rows = $$('#mylist .myrow'), row = rows[i], sh = $('#sheet');
  const mid = rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
  const step = row.offsetHeight + 8, y0 = ev.clientY, s0 = sh.scrollTop;
  let to = i, y = y0, raf = 0;
  row.classList.add('drag'); try{ h.setPointerCapture(ev.pointerId); }catch(e){}
  const place = () => {
    const dy = y - y0 + sh.scrollTop - s0, c = mid[i] + dy;
    to = mid.filter((m, k) => k !== i && m < c).length;
    row.style.transform = `translateY(${dy}px)`;
    rows.forEach((r, k) => { if(k !== i) r.style.transform = k > i && k <= to ? `translateY(${-step}px)` : k < i && k >= to ? `translateY(${step}px)` : ''; });
  };
  const edge = () => {   /* défile la feuille quand on approche du bord */
    const b = sh.getBoundingClientRect(), v = y < b.top + 60 ? -8 : y > b.bottom - 60 ? 8 : 0;
    if(v){ sh.scrollTop += v; place(); }
    raf = requestAnimationFrame(edge);
  };
  raf = requestAnimationFrame(edge);
  const mv = e => { y = e.clientY; place(); };
  const up = () => {
    cancelAnimationFrame(raf);
    h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up);
    rows.forEach(r => { r.style.transform = ''; }); row.classList.remove('drag');
    if(to !== i) myMove(i, to);
  };
  h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
}

/* ---- choix des exercices ---- */
function myPkList(){
  const w = norm(myPk.q).split(/\s+/).filter(Boolean);
  return EXERCISES.filter(e => (myPk.cat === 'all' || e.cat === myPk.cat) && eqMuOk(e, myPk.eq, myPk.mu) && (!myPk.fav || isFav(e.id))
    && w.every(x => (e._hay || (e._hay = norm(e.name + ' ' + e.muscles + ' ' + CAT_FR[e.cat]))).includes(x)));
}
function myDrawPick(){
  const n = myEd.items.length;
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>AJOUTER DES EXERCICES</h3><p>Touche un exercice pour l'ajouter. ${n ? n + ' dans le programme.' : ''}</p></div>
      <button class="xbtn" onclick="myPkDone()" aria-label="Retour au programme">✕</button></div>
    <div class="search" style="margin-top:4px"><span style="color:var(--txt3)">🔍</span>
      <input id="mypkq" type="search" placeholder="Pompes, traction, fessiers…" autocomplete="off" aria-label="Rechercher un exercice" value="${esc(myPk.q)}" oninput="myPk.q=this.value;myPkFill()"></div>
    <div class="chips" id="mypkc"></div>
    <div class="chips" id="mypke" style="margin-top:7px"></div>
    <div class="chips" id="mypkm" style="margin-top:7px"></div>
    <p class="eyebrow mut" id="mypkn" style="margin:12px 2px 0"></p>
    <div class="exlist" id="mypkl"></div>
    <div class="mypkdone"><button class="btn btn-acc" onclick="myPkDone()">${n ? `VOIR LE PROGRAMME (${n})` : 'RETOUR'}</button></div>`;
  myPkFill();
}
function myPkSet(k, v){ myPk[k] = v; myPkFill(); }
function myPkFill(){
  $('#mypkc').innerHTML = `<button class="chip ${myPk.fav?'on':''}" onclick="myPkSet('fav',!myPk.fav)">★ Favoris</button>`
    + [['all','Tout'], ...Object.entries(CAT_FR)].map(([k, n]) => `<button class="chip ${myPk.cat===k?'on':''}" onclick="myPkSet('cat','${k}')">${n}</button>`).join('');
  $('#mypke').innerHTML = eqMuChips('eq', myPk.eq, 'myPkEq');
  $('#mypkm').innerHTML = eqMuChips('mu', myPk.mu, 'myPkMu');
  const list = myPkList(), cnt = id => myEd.items.filter(it => it.id === id).length;
  $('#mypkn').textContent = `${list.length} exercice${list.length > 1 ? 's' : ''}`;
  $('#mypkl').innerHTML = list.length ? list.map(e => { const c = cnt(e.id); return `<button class="exrow" onclick="myAdd('${e.id}')">
      ${(e.img.length || e.gv) ? imgTag(e.img[0] || e.gv) : `<span class="ph">${catIcon(e.cat)}</span>`}
      <span class="eb"><h4>${esc(e.name)}</h4><div class="mu">${esc(e.muscles)}</div>
        <span class="tags"><span class="tg cat-${e.cat}">${CAT_FR[e.cat]}</span>${eqOf(e).filter(k => k !== 'none').map(k => `<span class="tg">${esc(EQ_FR[k])}</span>`).join('')}</span></span>
      <span class="mycnt ${c ? 'on' : ''}" id="mycnt-${e.id}">${c ? '✓' + (c > 1 ? ' ' + c : '') : '＋'}</span></button>`; }).join('')
    : `<p class="empty">Aucun exercice ne correspond.<br>Enlève un filtre.</p>`;
}
function myPkEq(k){ myPkSet('eq', k); }
function myPkMu(k){ myPkSet('mu', k); }
function myAdd(id){
  myEd.items.push(myDef(EX[id], myEd.fmt)); mySave();
  const c = myEd.items.filter(it => it.id === id).length, b = $('#mycnt-' + id);
  if(b){ b.textContent = '✓' + (c > 1 ? ' ' + c : ''); b.classList.add('on'); }
  const d = $('.mypkdone .btn'); if(d) d.textContent = `VOIR LE PROGRAMME (${myEd.items.length})`;
  toast(EX[id].name + ' ajouté');
}
function myPkDone(){ if(!myEd.items.length && !myGet(myEd.id)){ closeSheet(); return; } myView = 'edit'; myDraw(); $('#sheet').scrollTop = 0; }

/* ---- lancer ---- */
function mypStart(id){ const p = myGet(id); if(p) mypStartObj(p); }
function mypStartObj(p){
  const exos = p.items.filter(it => EX[it.id]).map(it => ({...EX[it.id], _tgt:it.v, _n:it.s, _rest:it.r}));
  if(!exos.length){ toast('Ajoute au moins un exercice'); return; }
  curProg = {name:p.name, ic:'✎', myp:myGet(p.id) ? p.id : null}; curFormat = p.fmt === 'series' ? 'series' : 'circuit';
  if($('#sheetbg').classList.contains('on')) closeSheet();
  launch(exos, p.fmt === 'series' ? 'Séries' : 'Circuit', {raw:true, warm:!!p.warm, cool:!!p.cool, tours:p.fmt === 'series' ? 0 : p.tours});
}

/* ---- copier une séance affichée en aperçu (programme, variante, séance générée) ---- */
function mypFromPend(){
  if(!pend) return;
  const fmt = curFormat === 'series' ? 'series' : 'circuit', f = pend.opts.factor || 1;
  const p = myNew({name:`${curProg ? curProg.name : 'SÉANCE'} · ${pend.lbl}`.toUpperCase(), fmt, warm:!!pend.opts.warm, cool:!!pend.opts.cool, tours:pend.opts.solo ? 1 : LEVELS[S.level].rounds});
  p.items = pend.exos.map(e => { const it = myDef(e, fmt); if(e.cat !== 'mob') it.v = Math.max(1, Math.round(it.v * f)); if(pend.opts.solo){ it.s = 1; it.r = 10; } return it; });
  myEd = p; mySave(); myView = 'edit'; myDraw(); $('#sheet').scrollTop = 0; toast('Copié dans Mes programmes');
}
function mypSharePend(){
  if(!pend) return;
  const fmt = curFormat === 'series' ? 'series' : 'circuit';
  mypShare({name:`${curProg ? curProg.name : 'SÉANCE'} · ${pend.lbl}`.toUpperCase().slice(0, 40), fmt, tours:LEVELS[S.level].rounds, warm:!!pend.opts.warm, cool:!!pend.opts.cool, items:pend.exos.map(e => myDef(e, fmt))});
}
const _drawPreview = drawPreview;
drawPreview = function(){
  _drawPreview.apply(this, arguments);
  if(!pend || (curProg && curProg.myp)) return;
  const d = document.createElement('div'); d.className = 'row2'; d.style.marginTop = '9px';
  d.innerHTML = `<button class="btn btn-gh btn-sm" onclick="mypFromPend()">✎ Copier et modifier</button><button class="btn btn-gh btn-sm" onclick="mypSharePend()">🔗 Partager</button>`;
  $('#sheet').appendChild(d);
  const s = document.createElement('div'); s.id = 'myshare'; $('#sheet').appendChild(s);
};

/* ---- partage par lien : tout tient dans l'adresse, rien n'est envoyé à un serveur ---- */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function mypLink(p){
  const c = {n:p.name, f:p.fmt === 'series' ? 1 : 0, t:p.tours, w:p.warm ? 1 : 0, c:p.cool ? 1 : 0, i:p.items.map(x => [x.id, x.s, x.v, x.r])};
  let base = 'https://sport-plus-six.vercel.app/';
  try{ if(/^https?:$/.test(location.protocol) && window.top === window) base = location.origin + location.pathname; }catch(e){}
  return base + '#s=' + b64u(JSON.stringify(c));
}
async function mypShare(p){
  const url = mypLink(p);
  if(navigator.share){
    try{ await navigator.share({title:'FORGE — ' + p.name, text:`Ma séance « ${p.name} » sur FORGE`, url}); return; }
    catch(e){ if(e && e.name === 'AbortError') return; }
  }
  try{ await navigator.clipboard.writeText(url); toast('Lien copié'); return; }catch(e){}
  const box = $('#myshare');
  if(box){ box.innerHTML = `<div class="optlab">Lien à copier</div><input class="myname mylink" readonly value="${esc(url)}" onclick="this.select()">`; const i = box.querySelector('input'); i.focus(); i.select(); }
}
function mypParse(h){
  const m = /^#s=([\w-]+)$/.exec(h || ''); if(!m) return null;
  try{
    const c = JSON.parse(unb64u(m[1])), num = (v, a, b, d) => Math.min(b, Math.max(a, Math.round(+v) || d));
    const items = (Array.isArray(c.i) ? c.i : []).filter(x => Array.isArray(x) && EX[x[0]]).slice(0, 40)
      .map(x => ({id:x[0], s:num(x[1], 1, 10, 3), v:num(x[2], 1, 600, 10), r:num(x[3], 0, 300, 30)}));
    if(!items.length) return null;
    return myNew({name:String(c.n || 'SÉANCE PARTAGÉE').slice(0, 40), fmt:c.f ? 'series' : 'circuit', tours:num(c.t, 1, 8, 3), warm:!!c.w, cool:!!c.c, items});
  }catch(e){ return null; }
}
let myShared = null;
function mypFromLink(){
  const p = mypParse(location.hash); if(!location.hash.startsWith('#s=')) return;
  try{ history.replaceState(null, '', location.pathname + location.search); }catch(e){}
  if(!p){ toast('Lien de séance illisible'); return; }
  myShared = p;
  const show = () => {   /* attend la fin de l'accueil des nouveaux ou d'une autre feuille */
    const ob = $('#onb');
    if((ob && !ob.hidden) || $('#sheetbg').classList.contains('on') || $('#run').classList.contains('on')) return setTimeout(show, 700);
    myDrawShared(); openSheet();
  };
  show();
}
function myDrawShared(){
  const p = myShared; myCss();
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>${esc(p.name)}</h3><p>Séance partagée avec toi · ${esc(myFmtLab(p))}</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
    <div class="kv"><div class="kvi"><i>Durée</i><b>≈ ${myMins(p)} min</b></div><div class="kvi"><i>Exercices</i><b>${p.items.length}</b></div><div class="kvi"><i>Séries</i><b>${mySets(p)}</b></div></div>
    <div class="exlist" style="margin-bottom:14px">${p.items.map(it => { const e = EX[it.id];
      return `<div class="pvrow">${(e.img.length || e.gv) ? imgTag(e.img[0] || e.gv) : `<span class="ph">${catIcon(e.cat)}</span>`}
        <span class="eb"><h4>${esc(e.name)}</h4><div class="mu">${p.fmt === 'series' ? it.s + ' × ' : ''}${e.type === 'time' ? it.v + ' s' : it.v + ' reps'} · repos ${it.r} s</div></span></div>`; }).join('')}</div>
    <button class="btn btn-acc" onclick="mypStartObj(myShared)">DÉMARRER</button>
    <button class="btn btn-gh btn-sm" style="width:100%;margin-top:9px" onclick="myEd=myShared;mySave();myView='edit';myDraw();toast('Ajouté à Mes programmes')">Enregistrer dans mes programmes</button>`;
}
window.addEventListener('hashchange', mypFromLink);

function myCss(){
  if(myStyled) return; myStyled = true;
  const s = document.createElement('style');
  s.textContent = `
.myname{width:100%;background:var(--surf);border:1px solid var(--line);border-radius:11px;padding:12px 13px;color:var(--txt);font:inherit;font-size:15px;font-weight:700;margin-bottom:14px;outline:none}
.myname:focus{border-color:var(--acc)}
.mylink{font-size:12px;font-weight:500}
.myrow{display:flex;gap:9px;align-items:center;background:var(--surf);border:1px solid var(--line);border-radius:12px;padding:8px 6px 8px 0;position:relative;transition:transform .16s}
.myrow.drag{z-index:3;transition:none;border-color:var(--acc);box-shadow:0 10px 28px rgba(0,0,0,.35)}
.myrow img,.myrow .ph{width:38px;height:38px;align-self:flex-start;border-radius:8px;flex:0 0 auto}
.myrow img{background:#fff;object-fit:cover;object-position:center 38%}
.myrow .ph{background:var(--surf3);display:flex;align-items:center;justify-content:center;font-size:18px}
.myrow .eb{flex:1;min-width:0}
.myrow h4{font-size:13.5px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.myh{width:30px;align-self:stretch;display:flex;align-items:center;justify-content:center;color:var(--txt3);font-size:19px;touch-action:none;cursor:grab;flex:0 0 auto;border-radius:8px}
.myh:focus-visible{outline:2px solid var(--acc)}
.mysteps{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.myst{display:inline-flex;align-items:center;background:var(--surf2);border:1px solid var(--line);border-radius:9px;padding:1px}
.myst button{width:26px;height:28px;border-radius:7px;color:var(--txt2);font-size:16px;line-height:1}
.myst button:active{background:var(--surf3)}
.myst b{min-width:20px;text-align:center;font-size:13px;font-variant-numeric:tabular-nums}
.myst i{font-style:normal;font-size:10px;color:var(--txt3);margin-left:1px}
.myst.big{flex:0 0 auto}
.mycnt{flex:0 0 auto;min-width:34px;height:34px;padding:0 8px;border-radius:17px;background:var(--surf2);color:var(--txt2);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}
.mycnt.on{background:var(--acc);color:var(--acc-t)}
.mypkdone{position:sticky;bottom:calc(-26px - var(--safe-b));padding:14px 0 calc(26px + var(--safe-b));margin-bottom:calc(-26px - var(--safe-b));background:linear-gradient(transparent,var(--bg2) 30%)}
.mypc{display:flex;gap:8px;margin-bottom:8px}
.mypm{flex:1;min-width:0;display:flex;gap:11px;align-items:center;background:var(--surf);border:1px solid var(--line);border-radius:var(--r);padding:10px;text-align:left}
.mypm img,.mypm .ph{width:48px;height:48px;border-radius:9px;flex:0 0 auto;background:#fff;object-fit:cover;object-position:center 38%}
.mypm .ph{background:var(--surf3);display:flex;align-items:center;justify-content:center;font-size:19px}
.mypm .eb{flex:1;min-width:0}.mypm h4{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mypm .mu{font-size:11.5px;color:var(--txt3)}
.mypgo{flex:0 0 56px;border-radius:var(--r);background:var(--acc);color:var(--acc-t);font-size:17px}
.btn[disabled]{opacity:.4;pointer-events:none}`;
  document.head.appendChild(s);
}
