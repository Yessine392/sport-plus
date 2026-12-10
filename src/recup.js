/* ─────────── NUTRITION & RÉCUPÉRATION ───────────
   Besoins du jour (calories, protéines, lipides, glucides) selon le profil, l'objectif et les séances
   réellement faites. Bilan du matin (sommeil, courbatures, énergie) → feu vert, séance allégée ou repos,
   qui règle aussi le volume des séances du coach (coBuild). État : S.nutri (profil), S.recup (bilans par jour). */
Object.assign(REFS, {
  morton2018:{n:"Morton et al., Br J Sports Med, 2018", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/"},
  schoenfeld2018:{n:"Schoenfeld & Aragon, J Int Soc Sports Nutr, 2018", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC5828430"},
  helms2014:{n:"Helms et al., J Int Soc Sports Nutr, 2014", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492"},
  iraki2019:{n:"Iraki et al., Sports, 2019", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710"},
  mifflin1990:{n:"Mifflin et al., Am J Clin Nutr, 1990", u:"https://pubmed.ncbi.nlm.nih.gov/2305711/"},
  ainsworth2011:{n:"Ainsworth et al., Med Sci Sports Exerc, 2011", u:"https://pubmed.ncbi.nlm.nih.gov/21681120/"},
  watson2015:{n:"Watson et al., Sleep, 2015", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/"},
  craven2022:{n:"Craven et al., Sports Med, 2022", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC9584849/"},
  dupuy2018:{n:"Dupuy et al., Front Physiol, 2018", u:"https://pmc.ncbi.nlm.nih.gov/articles/PMC5932411"},
});
SCIENCE.push(
  {t:"Protéines : 1,6 g par kilo suffit à la plupart", d:"Au-delà d'environ 1,6 g de protéines par kilo et par jour, ajouter des protéines n'augmente plus en moyenne les gains de muscle dus à la musculation (marge de l'estimation : jusqu'à 2,2 g/kg). Répartir environ 0,4 g/kg sur au moins quatre repas est une façon simple d'y arriver.",
   a:"La fiche Nutrition calcule ta cible en grammes et par repas, à partir de ton poids noté dans les mesures.", r:['morton2018','schoenfeld2018']},
  {t:"Calories : petit écart, dans un sens ou dans l'autre", d:"Pour perdre du gras sans perdre de muscle, viser une perte d'environ 0,5 à 1 % du poids par semaine, avec plus de protéines (2,3 à 3,1 g/kg de masse maigre). Pour prendre du muscle, un surplus de 10 à 20 % suffit aux débutants et intermédiaires, moins aux confirmés.",
   a:"Ta dépense est estimée par l'équation de Mifflin-St Jeor, ton activité quotidienne et les minutes de séance réellement faites ces 14 derniers jours. L'objectif applique ensuite l'écart conseillé.", r:['helms2014','iraki2019','mifflin1990','ainsworth2011']},
  {t:"Le sommeil fait partie de l'entraînement", d:"Les adultes devraient dormir 7 heures ou plus par nuit. Une nuit écourtée ou blanche fait baisser la performance physique d'environ 7 % en moyenne, surtout pour les efforts de l'après-midi et du soir.",
   a:"Le bilan du matin tient compte de tes trois dernières nuits. Nuits courtes : le coach réduit le volume.", r:['watson2015','craven2022']},
  {t:"Courbatures : le massage en tête", d:"Parmi les techniques de récupération étudiées, le massage réduit le plus les courbatures et la fatigue ressentie. La récupération active, la compression et l'immersion dans l'eau aident aussi un peu ; les étirements, non.",
   a:"Courbatures fortes : l'app propose une séance de mobilité légère plutôt qu'une séance dure.", r:['dupuy2018']}
);

const RC_SLEEP = [[5,'< 6 h'],[6.5,'6-7 h'],[7.5,'7-8 h'],[8.5,'8 h +']];
const RC_DOMS = [[0,'Aucune'],[1,'Légères'],[2,'Fortes']];
const RC_EN = [[0,'Basse'],[1,'Normale'],[2,'Haute']];
const NU_ACT = [[1.4,'Assis','Bureau, peu de marche'],[1.55,'Actif','Debout, marche souvent'],[1.75,'Très actif','Métier physique']];
const NU_GOAL = {perte:{n:'Perdre du gras', ic:'🔥'}, maintien:{n:'Maintenir', ic:'⚖️'}, prise:{n:'Prendre du muscle', ic:'💪'}};
const NU_FOOD = [['Blanc de poulet cuit, 100 g',30],['Thon en boîte, 1 boîte égouttée',25],['Skyr ou fromage blanc, 250 g',22],['3 œufs',19],['Lentilles cuites, 250 g',22],['Tofu ferme, 150 g',20]];
let rcForm = null, rcTab = 'recup';

const rcKey = ts => { const d = new Date(ts); return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate(); };
function rcState(){
  if(!S.recup || typeof S.recup !== 'object') S.recup = {};
  if(!S.nutri || typeof S.nutri !== 'object') S.nutri = null;
}
const rcToday = () => (rcState(), S.recup[rcKey(Date.now())] || null);
function rcPrune(){ const lim = Date.now() - 60 * 864e5; Object.keys(S.recup).forEach(k => { const [y,m,d] = k.split('-'); if(new Date(y, m-1, d) < lim) delete S.recup[k]; }); }

/* ── Récupération ── */
/* Charge des séances : minutes × effort (0-10, 6 par défaut si non noté). */
const rcLoad = (a, b) => S.hist.filter(h => h.d >= a && h.d < b).reduce((s, h) => s + h.m * (h.rpe != null ? h.rpe : 6), 0);
function rcStreak(){
  let n = 0; const t = new Date(); t.setHours(0,0,0,0);
  for(let i = 1; i <= 14; i++){ const a = t - i*864e5; if(S.hist.some(h => h.d >= a && h.d < a + 864e5 && !h.solo)) n++; else break; }
  return n;
}
/* Note de forme du jour sur 100 et ce qu'elle implique. */
function rcScore(){
  const r = rcToday(); if(!r) return null;
  let sc = 100; const why = [];
  if(r.sl < 6){ sc -= 30; why.push('nuit courte'); } else if(r.sl < 7){ sc -= 12; why.push('nuit un peu courte'); }
  const nights = [0,1,2].map(i => S.recup[rcKey(Date.now() - i*864e5)]).filter(Boolean);
  const avg = nights.reduce((s, x) => s + x.sl, 0) / nights.length;
  if(nights.length >= 2 && avg < 6.5){ sc -= 10; why.push('dette de sommeil'); }
  if(r.dm === 1){ sc -= 10; why.push('courbatures'); } else if(r.dm === 2){ sc -= 30; why.push('courbatures fortes'); }
  if(r.en === 0){ sc -= 20; why.push('énergie basse'); } else if(r.en === 2) sc += 5;
  const t = new Date().setHours(0,0,0,0), l2 = rcLoad(t - 2*864e5, t + 864e5), l28 = rcLoad(t - 28*864e5, t + 864e5) / 14;
  if(l2 > 600 && l2 > l28 * 1.6){ sc -= 10; why.push('deux jours chargés'); }
  const st = rcStreak(); if(st >= 5){ sc -= 10; why.push(`${st} jours d'affilée`); }
  sc = Math.max(0, Math.min(100, sc));
  const lv = sc >= 75 ? 2 : sc >= 50 ? 1 : 0;
  return {sc, lv, why, f:[.7, .85, 1][lv],
    t:['Repos ou mobilité', 'Séance allégée', 'Feu vert'][lv],
    d:['Ton corps demande du calme : une séance de mobilité ou une marche fera plus de bien qu\'une séance dure.',
       'Tu peux t\'entraîner, avec un peu moins de volume et 2 ou 3 répétitions en réserve.',
       'Tout est au vert : séance normale.'][lv]};
}
/* Heures depuis le dernier travail de chaque groupe. */
function rcGroups(){
  return ['push','pull','legs','core'].map(c => {
    const h = S.hist.find(x => x.cats && x.cats[c] && !x.solo);
    const hr = h ? (Date.now() - h.d) / 36e5 : null;
    return {c, hr, ok: hr == null || hr >= 48};
  });
}

/* ── Nutrition ── */
const nuWeight = () => { const b = typeof bodyLast === 'function' ? bodyLast('w') : null; return b ? b.w : (S.nutri && S.nutri.kg) || null; };
const nuFat = () => { const b = typeof bodyLast === 'function' ? bodyLast('mg') : null; return b ? b.mg : null; };
function nuCalc(){
  const n = S.nutri, kg = nuWeight(); if(!n || !kg || !n.age || !n.cm) return null;
  const bmr = 10*kg + 6.25*n.cm - 5*n.age + (n.sex === 'f' ? -161 : 5);
  const t = Date.now(), min14 = S.hist.filter(h => h.d > t - 14*864e5).reduce((s, h) => s + h.m, 0);
  const train = min14 / 14 * 5 * 3.5 * kg / 200;                 /* environ 5 MET pour une séance de renforcement */
  const tdee = bmr * n.act + train;
  let kcal = tdee, note;
  if(n.goal === 'perte'){ const d = Math.min(tdee * .25, kg * .007 * 7700 / 7); kcal = tdee - d; note = `Écart de ${Math.round(d)} kcal par jour : environ ${fmtN(kg*.007, 1)} kg de moins par semaine.`; }
  else if(n.goal === 'prise'){ const p = S.level >= 3 ? .05 : .1; kcal = tdee * (1 + p); note = `Surplus de ${Math.round(p*100)} % : vise ${fmtN(kg*.0025, 2)} à ${fmtN(kg*.005, 2)} kg de plus par semaine. Plus vite, c'est surtout du gras.`; }
  else note = 'Ton poids doit rester stable à ±1 kg sur un mois. Sinon, ajuste de 150 kcal.';
  const mg = nuFat();
  const prot = n.goal === 'perte' ? (mg ? Math.min(2.6, 2.4 * (1 - mg/100)) * kg : 2.2 * kg) : 1.6 * kg;
  const fat = kcal * .25 / 9, carb = Math.max(0, (kcal - prot*4 - fat*9) / 4);
  return {kg, bmr, tdee, train, kcal, note, prot, pmax:2.2*kg, meal:.4*kg, fat, carb, mg};
}

/* ── Écran ── */
function openRecup(tab){
  rcState(); if(tab) rcTab = tab;
  const n = S.nutri;
  rcForm = n ? Object.assign({}, n) : {sex:'h', age:30, cm:175, kg:nuWeight() || 75, act:1.4,
    goal:S.coach ? ({muscle:'prise', force:'maintien'}[S.coach.goal] || 'maintien') : 'maintien'};
  drawRecup(); openSheet();
}
function drawRecup(){
  rcStyle();
  const opt = (on, js, lab) => `<button class="opt ${on?'on':''}" onclick="${js}">${lab}</button>`;
  const tabs = `<div class="optrow rc-tabs">${opt(rcTab==='recup', "rcTab='recup';drawRecup()", '😴 Récupération')}${opt(rcTab==='nutri', "rcTab='nutri';drawRecup()", '🍽️ Nutrition')}</div>`;
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-head"><div><h3>RÉCUP & NUTRITION</h3><p>Ce qui se passe entre deux séances compte autant que la séance.</p></div>
      <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
    ${tabs}${rcTab === 'recup' ? rcRecupHtml(opt) : rcNutriHtml(opt)}
    <p class="note" style="margin:14px 0">Estimations à partir de moyennes publiées : elles ne remplacent pas l'avis d'un médecin ou d'un diététicien, surtout en cas de maladie, de grossesse ou de trouble alimentaire.</p>
    <button class="btn btn-gh btn-sm" onclick="closeSheet()">Fermer</button>`;
}
function rcRecupHtml(opt){
  const r = rcToday() || {}, s = rcScore(), g = rcGroups();
  const row = (lab, list, k) => `<div class="optlab">${lab}</div><div class="optrow">${list.map(([v,l]) => opt(r[k] === v, `rcSet('${k}',${v})`, l)).join('')}</div>`;
  const nights = Array.from({length:7}, (_, i) => { const d = Date.now() - (6-i)*864e5, x = S.recup[rcKey(d)]; return {d, sl:x ? x.sl : null}; });
  return `${row('Ta nuit', RC_SLEEP, 'sl')}${row('Courbatures', RC_DOMS, 'dm')}${row('Énergie', RC_EN, 'en')}
    ${s ? `<div class="rc-verdict lv${s.lv}"><b>${s.sc}</b><span><h4>${s.t}</h4><p>${esc(s.d)}</p>${s.why.length ? `<p class="rc-why">${esc(s.why.join(' · '))}</p>` : ''}</span></div>
      ${s.lv < 2 && S.coach ? `<p class="cch-msg">Le coach réduit le volume de ta prochaine séance de ${Math.round((1-s.f)*100)} %.</p>` : ''}
      ${s.lv === 0 ? `<button class="btn btn-acc" style="margin:10px 0 4px" onclick="closeSheet();startMobility()">MOBILITÉ DOUCE · 10 MIN</button>` : ''}`
    : `<p class="sub cch-hint" style="margin-top:8px">Réponds aux trois questions pour avoir ta note du jour.</p>`}
    <div class="optlab">Sommeil, 7 derniers jours</div>
    <div class="rc-sleep">${nights.map(x => `<span><i style="height:${x.sl ? Math.min(100, x.sl/9*100) : 4}%" class="${x.sl == null ? 'no' : x.sl < 7 ? 'lo' : ''}"></i><em>${DAY_S[(new Date(x.d).getDay()+6)%7]}</em></span>`).join('')}</div>
    <p class="sub cch-hint" style="margin-top:4px">Repère : 7 heures ou plus par nuit.</p>
    <div class="optlab">Groupes musculaires</div>
    <div class="rc-grp">${g.map(x => `<span class="${x.ok?'ok':'wait'}"><b>${esc(CAT_FR[x.c])}</b>${x.hr == null ? 'pas encore travaillé' : x.ok ? 'reposé' : `encore ${Math.ceil(48 - x.hr)} h`}</span>`).join('')}</div>
    <p class="sub cch-hint" style="margin-top:6px">Repère de 48 h entre deux séances dures d'un même groupe. ${rcStreak() >= 5 ? 'Tu enchaînes depuis ' + rcStreak() + ' jours : prévois un jour de repos.' : ''}</p>`;
}
function rcNutriHtml(opt){
  const f = rcForm, hasW = typeof bodyLast === 'function' && bodyLast('w');
  const num = (k, lab, u, min, max) => `<label class="rc-num"><span>${lab}</span><input type="number" inputmode="decimal" min="${min}" max="${max}" value="${f[k] || ''}" onchange="rcForm.${k}=+this.value;rcSaveN()"> ${u}</label>`;
  const c = nuCalc();
  return `<div class="optlab">Ton objectif</div>
    <div class="optrow" style="flex-wrap:wrap">${Object.entries(NU_GOAL).map(([k,g]) => opt(f.goal===k, `rcForm.goal='${k}';rcSaveN()`, `${g.ic} ${esc(g.n)}`)).join('')}</div>
    <div class="optlab">Profil</div>
    <div class="optrow">${opt(f.sex==='h', "rcForm.sex='h';rcSaveN()", 'Homme')}${opt(f.sex==='f', "rcForm.sex='f';rcSaveN()", 'Femme')}</div>
    <div class="rc-nums">${num('age','Âge','ans',14,99)}${num('cm','Taille','cm',120,230)}${hasW ? `<label class="rc-num"><span>Poids</span><b>${fmtN(hasW.w,1)}</b> kg</label>` : num('kg','Poids','kg',30,250)}</div>
    ${hasW ? '' : `<p class="sub cch-hint" style="margin-top:4px">Astuce : note ton poids dans Stats › Mensurations, la fiche suivra son évolution.</p>`}
    <div class="optlab">Hors séances, tu es plutôt…</div>
    <div class="optrow">${NU_ACT.map(([v,l]) => opt(f.act===v, `rcForm.act=${v};rcSaveN()`, l)).join('')}</div>
    <p class="sub cch-hint">${esc(NU_ACT.find(a => a[0]===f.act)[2])}.</p>
    ${c ? `<div class="rc-kcal"><b>${fmtN(Math.round(c.kcal/10)*10)}</b><span>kcal par jour</span></div>
      <div class="rc-macro">
        <span><b>${Math.round(c.prot)} g</b>protéines</span>
        <span><b>${Math.round(c.carb)} g</b>glucides</span>
        <span><b>${Math.round(c.fat)} g</b>lipides</span></div>
      <p class="cch-msg">${esc(c.note)}</p>
      <div class="scard"><span class="vl">PROTÉINES</span>
        <p>${Math.round(c.prot)} g par jour, soit environ <b>${Math.round(c.meal)} g sur 4 repas</b>. ${f.goal === 'perte' ? 'En perte de poids, viser plus haut protège le muscle.' : `Au-delà de ${Math.round(c.pmax)} g, aucun gain supplémentaire attendu.`}</p>
        <p class="ssrc">Environ ${Math.round(c.meal)} g, c'est par exemple :</p>
        <ul class="rc-food">${NU_FOOD.map(([n,g]) => `<li><span>${esc(n)}</span><b>≈ ${g} g</b></li>`).join('')}</ul></div>
      <p class="sub cch-hint" style="margin-top:8px">Dépense estimée : ${fmtN(Math.round(c.bmr))} kcal au repos, ${fmtN(Math.round(c.tdee))} kcal au total, dont ${fmtN(Math.round(c.train))} pour tes séances (moyenne sur 14 jours).${c.mg ? ` Masse grasse notée : ${fmtN(c.mg,1)} %.` : ''}</p>
      <button class="lnk rc-src" onclick="openScience()">Sur quoi reposent ces chiffres ?</button>`
    : `<p class="sub cch-hint" style="margin-top:10px">Renseigne ton âge, ta taille et ton poids pour voir tes besoins.</p>`}`;
}
function rcSet(k, v){
  rcState(); const key = rcKey(Date.now());
  const r = S.recup[key] = S.recup[key] || {}; r[k] = v;
  rcPrune(); save(); drawRecup(); rcHome();
}
function rcSaveN(){
  const f = rcForm;
  if(f.age && f.cm && (f.kg || nuWeight())) S.nutri = Object.assign({}, f);
  save(); drawRecup(); rcHome();
}

/* ── Carte d'accueil, sous le coach ── */
function rcHome(){
  rcStyle();
  let box = $('#recup');
  if(!box){ const c = $('#coach'); if(!c) return; box = document.createElement('div'); box.id = 'recup'; c.after(box); }
  const r = rcToday(), s = rcScore(), c = nuCalc();
  const done = r && r.sl != null && r.dm != null && r.en != null;
  box.innerHTML = `<button class="gencard rc-card" onclick="openRecup('recup')">
      <span class="gi">${s ? ['🛌','🌤️','🟢'][s.lv] : '😴'}</span>
      <span style="flex:1;min-width:0"><h4>${s && done ? `Forme du jour : ${s.sc}/100 · ${esc(s.t)}` : 'Comment tu te sens ce matin ?'}</h4>
        <p>${s && done ? esc(s.d) : 'Sommeil, courbatures, énergie : 3 touches pour adapter la séance du jour.'}</p></span>
      <span style="color:var(--txt3);font-size:18px">›</span></button>
    <button class="gencard rc-card" onclick="openRecup('nutri')">
      <span class="gi">🍽️</span>
      <span style="flex:1;min-width:0"><h4>${c ? `${fmtN(Math.round(c.kcal/10)*10)} kcal · ${Math.round(c.prot)} g de protéines` : 'Mes besoins nutritionnels'}</h4>
        <p>${c ? esc(NU_GOAL[S.nutri.goal].n) + ` · environ ${Math.round(c.meal)} g de protéines par repas` : 'Calories et protéines selon ton objectif, sources à l\'appui.'}</p></span>
      <span style="color:var(--txt3);font-size:18px">›</span></button>`;
}

/* ── Liens avec le reste de l'app ── */
{
  const rh = renderHome; renderHome = function(){ rh.apply(this, arguments); rcState(); rcHome(); };
  /* Coach : la forme du jour règle le volume de la séance. */
  const cb = coBuild; coBuild = function(){
    const s = cb.apply(this, arguments), sc = rcScore();
    if(sc && sc.lv < 2){
      s.factor = Math.round(s.factor * sc.f * 100) / 100;
      s.notes.unshift(`Forme du jour ${sc.sc}/100 (${sc.why.join(', ') || 'récupération incomplète'}) : volume réduit de ${Math.round((1-sc.f)*100)} %.`);
    }
    return s;
  };
  /* Fin de séance : rappel protéines et sommeil. */
  const ce = coachEnd; coachEnd = function(entry, early){
    ce.apply(this, arguments);
    const old = $('#rc-tip'); if(old) old.remove();
    if(early || entry.solo) return;
    const c = nuCalc(), el = document.createElement('p');
    el.id = 'rc-tip'; el.className = 'sub'; el.style.cssText = 'font-size:12.5px;color:var(--txt2);max-width:330px;margin-top:14px;text-align:center';
    el.textContent = c ? `Récup : environ ${Math.round(c.meal)} g de protéines au prochain repas, et vise 7 h de sommeil cette nuit.`
      : 'Récup : un repas avec des protéines dans les heures qui viennent, et 7 h de sommeil cette nuit.';
    const a = $('#ov-done .acts'); if(a) a.before(el);
  };
}

let rcStyled = false;
function rcStyle(){
  if(rcStyled) return; rcStyled = true;
  const s = document.createElement('style'); s.textContent = `
.rc-card{margin-top:11px}
.rc-tabs{margin-bottom:6px}
.rc-verdict{display:flex;gap:14px;align-items:center;margin-top:16px;padding:14px;border-radius:var(--r2,18px);background:var(--surf);border:1px solid var(--line)}
.rc-verdict>b{font-size:34px;font-weight:800;min-width:62px;text-align:center}
.rc-verdict.lv2>b{color:var(--acc)} .rc-verdict.lv1>b{color:#E8A23A} .rc-verdict.lv0>b{color:#E5604D}
.rc-verdict h4{font-size:16px;font-weight:800;margin-bottom:3px}
.rc-verdict p{font-size:12.5px;color:var(--txt2);line-height:1.45}
.rc-why{color:var(--txt3)!important;margin-top:4px}
.rc-sleep{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;height:84px;align-items:end}
.rc-sleep span{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;gap:4px}
.rc-sleep i{display:block;width:70%;border-radius:5px 5px 2px 2px;background:var(--acc)}
.rc-sleep i.lo{background:#E8A23A} .rc-sleep i.no{background:var(--line2)}
.rc-sleep em{font-style:normal;font-size:10.5px;color:var(--txt3)}
.rc-grp{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.rc-grp span{padding:9px 10px;border-radius:10px;border:1px solid var(--line);font-size:11.5px;color:var(--txt3);display:flex;flex-direction:column;gap:2px}
.rc-grp b{font-size:13px;color:var(--txt)}
.rc-grp .ok{border-color:color-mix(in srgb, var(--acc) 45%, transparent)}
.rc-nums{margin-bottom:4px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.rc-num{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);font-size:12px;color:var(--txt3)}
.rc-num span{width:100%;font-size:10.5px;text-transform:uppercase;letter-spacing:.04em}
.rc-num input{width:52px;background:transparent;border:0;color:var(--txt);font:inherit;font-size:17px;font-weight:700;padding:0}
.rc-num b{font-size:17px;color:var(--txt)}
.rc-kcal{text-align:center;margin:18px 0 8px}
.rc-kcal b{display:block;font-size:40px;font-weight:800;line-height:1;color:var(--acc)}
.rc-kcal span{font-size:12px;color:var(--txt3)}
.rc-macro{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center}
.rc-macro span{padding:10px 4px;border-radius:12px;background:var(--surf);border:1px solid var(--line);font-size:11px;color:var(--txt3)}
.rc-macro b{display:block;font-size:18px;color:var(--txt)}
.rc-food{list-style:none;padding:0;margin:6px 0 0;font-size:12.5px}
.rc-food li{display:flex;justify-content:space-between;padding:5px 0;border-top:1px solid var(--line);color:var(--txt2)}
.rc-src{background:none;border:0;color:var(--acc);padding:0;font-size:12.5px;margin-top:6px}
`; document.head.appendChild(s);
}
