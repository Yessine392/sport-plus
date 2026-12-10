/* ─────────── COMPTE ET SYNCHRO (facultatif) ───────────
   Compte e-mail + mot de passe, servi par api/sync.js (fonction Vercel, base Neon).
   Les données restent d'abord sur l'appareil ; la copie en ligne est fusionnée à chaque synchro.
   Fusion à trois : la dernière version synchronisée (base) dit ce qui a été ajouté ou effacé de chaque côté. */
const SYNC_API = 'api/sync';
const SYNC_LS = 'forge.sync', SYNC_BASE = 'forge.sync.base', SYNC_LOCAL = ['voiceName'];
let syncBusy = false, syncTimer = 0, syncMail = '', syncErr = '';

const syncOn = () => /^https?:$/.test(location.protocol);
function syncSess(){ try{ return JSON.parse(localStorage.getItem(SYNC_LS) || 'null'); }catch(e){ return null; } }
function syncSetSess(s){ try{ s ? localStorage.setItem(SYNC_LS, JSON.stringify(s)) : localStorage.removeItem(SYNC_LS); }catch(e){} }
function syncGetBase(){ try{ return JSON.parse(localStorage.getItem(SYNC_BASE) || 'null'); }catch(e){ return null; } }
function syncSetBase(b){ try{ b ? localStorage.setItem(SYNC_BASE, JSON.stringify(b)) : localStorage.removeItem(SYNC_BASE); }catch(e){} }

async function syncApi(method, body){
  const s = syncSess(), h = {'Content-Type': 'application/json'};
  if(s && s.tok) h.Authorization = 'Bearer ' + s.tok;
  const r = await fetch(SYNC_API, {method, headers: h, cache: 'no-store', body: body ? JSON.stringify(body) : undefined});
  let j = null; try{ j = await r.json(); }catch(e){}
  if(!r.ok){
    const e = new Error((j && j.error) || ('HTTP ' + r.status)); e.status = r.status;
    if(r.status === 401 && j && j.error === 'session' && s){ syncSetSess(null); syncSetBase(null); syncErr = 'Session terminée : reconnecte-toi.'; }
    throw e;
  }
  return j;
}

/* ── fusion ── */
function syncList(b, l, r, key, prefer){
  b = Array.isArray(b) ? b : []; l = Array.isArray(l) ? l : []; r = Array.isArray(r) ? r : [];
  const bk = new Set(b.map(key)), rk = new Map(r.map(x => [key(x), x])), out = new Map();
  for(const x of l){ const k = key(x); if(rk.has(k)) out.set(k, prefer === 'r' ? rk.get(k) : x); else if(!bk.has(k)) out.set(k, x); }
  for(const [k, x] of rk) if(!out.has(k) && !bk.has(k)) out.set(k, x);
  return [...out.values()];
}
function syncMerge(base, loc, rem){
  const prefer = !base || (+rem._mt || 0) > (+loc._mt || 0) ? 'r' : 'l';
  const out = JSON.parse(JSON.stringify(prefer === 'r' ? rem : loc));
  SYNC_LOCAL.forEach(k => { if(k in loc) out[k] = loc[k]; });
  base = base || {};
  out.hist = syncList(base.hist, loc.hist, rem.hist, x => x.d, prefer).sort((a,b) => b.d - a.d).slice(0, 1000);
  out.body = syncList(base.body, loc.body, rem.body, x => x.d, prefer).sort((a,b) => a.d - b.d);
  out.fav = syncList(base.fav, loc.fav, rem.fav, x => x, prefer);
  const bl = base.log || {}, ll = loc.log || {}, rl = rem.log || {};
  out.log = {};
  new Set([...Object.keys(ll), ...Object.keys(rl)]).forEach(id => {
    const L = syncList(bl[id], ll[id], rl[id], x => x.d, prefer).sort((a,b) => a.d - b.d);
    if(L.length) out.log[id] = L;
  });
  out._mt = Math.max(+loc._mt || 0, +rem._mt || 0);
  return out;
}

/* ── synchro ── */
const syncRunning = () => { const r = document.getElementById('run'); return r && r.classList.contains('on') && !finished; };
async function syncNow(manual){
  if(!syncOn() || !syncSess() || syncBusy) return;
  if(syncRunning()){ syncLater(30000); return; }
  if(!navigator.onLine){ if(manual) toast('Hors ligne : synchro plus tard'); syncDraw(); return; }
  syncBusy = true; syncDraw();
  try{
    const rem = (await syncApi('GET')).data;
    const loc = JSON.parse(JSON.stringify(S)), mt = S._mt;
    const merged = rem ? clean(syncMerge(syncGetBase(), loc, rem)) : loc;
    const txt = JSON.stringify(merged);
    if(!rem || txt !== JSON.stringify(rem))
      await syncApi('PUT', {data: merged});
    syncSetBase(merged);
    const n = syncSess(); if(n){ n.last = Date.now(); syncSetSess(n); }
    syncErr = '';
    if(txt !== JSON.stringify(loc)){
      if(S._mt !== mt || syncRunning()) syncLater(3000);      // modifié pendant l'échange : on refera un tour
      else { S = merged; try{ localStorage.setItem(LS, txt); }catch(e){} syncRedraw(); if(manual) toast('Données synchronisées'); }
    } else if(manual) toast('Déjà à jour');
  }catch(e){
    if(e.status !== 401) syncErr = navigator.onLine ? 'Synchro impossible pour le moment.' : '';
    if(manual) toast(navigator.onLine ? 'Synchro impossible' : 'Hors ligne : synchro plus tard');
  }finally{ syncBusy = false; syncDraw(); }
}
function syncLater(ms){ clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(false), ms); }
function syncRedraw(){
  [renderHome, renderSettings, renderLib, renderStats].forEach(f => { try{ f(); }catch(e){} });
}

/* Chaque enregistrement local date l'état et prévoit une synchro quelques secondes plus tard. */
const syncSave0 = save;
save = function(){ S._mt = Date.now(); syncSave0(); if(syncOn() && syncSess()) syncLater(4000); };

/* ── connexion ── */
const SYNC_MSG = {email:'Adresse e-mail invalide.', password:'Mot de passe : 8 caractères au moins.', exists:'Un compte existe déjà avec cette adresse : connecte-toi.',
  bad:'E-mail ou mot de passe incorrect.', locked:'Trop d\'essais : réessaie dans 15 minutes.'};
async function syncAuth(action){
  const email = ($('#sy-mail').value || '').trim().toLowerCase(), password = $('#sy-pw').value || '';
  syncMail = email;
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ syncErr = SYNC_MSG.email; syncDraw(); return; }
  if(password.length < 8){ syncErr = SYNC_MSG.password; syncDraw(); return; }
  if(!navigator.onLine){ toast('Connexion internet nécessaire'); return; }
  syncBusy = true; syncErr = ''; syncDraw();
  try{
    const j = await syncApi('POST', {action, email, password});
    syncSetSess({tok: j.token, email: j.email, last: 0}); syncSetBase(null);
    toast(action === 'signup' ? 'Compte créé' : 'Connecté'); setTimeout(() => syncNow(true), 0);
  }catch(e){ syncErr = SYNC_MSG[e.message] || 'Service indisponible pour le moment.'; }
  finally{ syncBusy = false; syncDraw(); }
}
function syncLogout(){
  if(syncSess()) syncApi('POST', {action:'logout'}).catch(() => {});
  setTimeout(() => { syncSetSess(null); syncSetBase(null); syncErr = ''; syncDraw(); }, 0);
  toast('Déconnecté : tes données restent sur cet appareil');
}
async function syncDelete(){
  syncBusy = true; syncDraw();
  try{ await syncApi('POST', {action:'delete'}); syncSetSess(null); syncSetBase(null); toast('Compte et copie en ligne supprimés'); }
  catch(e){ toast('Suppression impossible'); }
  finally{ syncBusy = false; syncDraw(); }
}

/* ── interface : bloc « Compte » dans Réglages, juste avant la sauvegarde ── */
function syncDraw(){
  if(!syncOn()) return;
  let box = document.getElementById('syncbox');
  if(!box){
    const exp = document.getElementById('exportbtn'); if(!exp) return;
    const head = exp.closest('.row2').previousElementSibling;
    head.insertAdjacentHTML('beforebegin', '<div class="sec-head"><h2 class="sec">Compte (facultatif)</h2></div><div id="syncbox"></div>');
    box = document.getElementById('syncbox');
    const st = document.createElement('style');
    st.textContent = '#syncbox p{font-size:13px;color:var(--txt2);line-height:1.5;margin:0 0 10px}#syncbox .sy-in{width:100%;box-sizing:border-box;background:var(--surf);border:1px solid var(--line2);border-radius:11px;color:var(--txt);padding:12px;font-size:16px;margin-bottom:9px}#syncbox .sy-err{color:#e5484d}#syncbox .lnk{margin-top:8px}#syncbox .sy-small{font-size:11.5px;color:var(--txt3);margin:9px 0 0}';
    document.head.appendChild(st);
  }
  const s = syncSess(), dis = syncBusy ? ' disabled' : '', err = syncErr ? `<p class="sy-err">${esc(syncErr)}</p>` : '';
  if(s){
    const when = syncBusy ? 'Synchronisation…' : !navigator.onLine ? 'Hors ligne : la synchro reprendra au retour du réseau.'
      : s.last ? 'Dernière synchro : ' + new Date(s.last).toLocaleString('fr-FR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}) : 'Pas encore synchronisé.';
    box.innerHTML = `<p>Connecté : <b>${esc(s.email || '')}</b><br>${when}</p>${err}
      <div class="row2"><button class="btn btn-gh btn-sm" onclick="syncNow(true)"${dis}>Synchroniser</button><button class="btn btn-gh btn-sm" onclick="syncLogout()"${dis}>Se déconnecter</button></div>
      <button class="lnk" id="sy-del"${dis}>Supprimer mon compte en ligne</button>`;
    const d = document.getElementById('sy-del');
    if(d) d.onclick = e => armConfirm(e.currentTarget, 'Supprimer le compte — confirmer ?', syncDelete);
  } else {
    box.innerHTML = `<p>Retrouve ton historique, tes favoris et tes progrès sur tous tes appareils. Sans compte, l'app marche comme avant.</p>${err}
      <input class="sy-in" id="sy-mail" type="email" autocomplete="username" placeholder="ton@email.fr" aria-label="Adresse e-mail" value="${esc(syncMail)}">
      <input class="sy-in" id="sy-pw" type="password" autocomplete="current-password" placeholder="Mot de passe (8 caractères au moins)" aria-label="Mot de passe">
      <div class="row2"><button class="btn btn-acc btn-sm" onclick="syncAuth('login')"${dis}>Se connecter</button><button class="btn btn-gh btn-sm" onclick="syncAuth('signup')"${dis}>Créer un compte</button></div>
      <p class="sy-small">Mot de passe oublié : pas de récupération possible pour l'instant, garde-le bien.</p>`;
  }
}

if(syncOn()){
  addEventListener('online', () => { syncDraw(); syncNow(false); });
  addEventListener('offline', syncDraw);
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && syncSess()) syncLater(800); });
  setTimeout(() => { syncDraw(); if(syncSess()) syncNow(false); }, 0);
}
