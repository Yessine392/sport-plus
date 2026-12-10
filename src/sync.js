/* ─────────── COMPTE ET SYNCHRO (facultatif) ───────────
   Connexion par e-mail (code à 6 chiffres ou lien) sur Supabase, appelé en fetch simple.
   Les données restent d'abord sur l'appareil ; la copie en ligne est fusionnée à chaque synchro.
   Fusion à trois : la dernière version synchronisée (base) dit ce qui a été ajouté ou effacé de chaque côté. */
const SYNC_URL = '';   // https://<ref>.supabase.co
const SYNC_KEY = '';   // clé publique (anon / publishable)
const SYNC_LS = 'forge.sync', SYNC_BASE = 'forge.sync.base', SYNC_LOCAL = ['voiceName'];
let syncBusy = false, syncTimer = 0, syncStep = null, syncMail = '', syncErr = '';

const syncOn = () => !!(SYNC_URL && SYNC_KEY);
function syncSess(){ try{ return JSON.parse(localStorage.getItem(SYNC_LS) || 'null'); }catch(e){ return null; } }
function syncSetSess(s){ try{ s ? localStorage.setItem(SYNC_LS, JSON.stringify(s)) : localStorage.removeItem(SYNC_LS); }catch(e){} }
function syncGetBase(){ try{ return JSON.parse(localStorage.getItem(SYNC_BASE) || 'null'); }catch(e){ return null; } }
function syncSetBase(b){ try{ b ? localStorage.setItem(SYNC_BASE, JSON.stringify(b)) : localStorage.removeItem(SYNC_BASE); }catch(e){} }

async function syncApi(path, opt){
  opt = opt || {};
  const s = syncSess(), h = Object.assign({apikey: SYNC_KEY, 'Content-Type': 'application/json'}, opt.headers || {});
  if(s && s.at && !opt.anon) h.Authorization = 'Bearer ' + s.at;
  const r = await fetch(SYNC_URL + path, {method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined});
  const t = await r.text(); let j = null; try{ j = t ? JSON.parse(t) : null; }catch(e){}
  if(!r.ok){ const e = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ('HTTP ' + r.status)); e.status = r.status; e.code = j && (j.error_code || j.code); throw e; }
  return j;
}
function syncKeep(j, email){
  syncSetSess({at: j.access_token, rt: j.refresh_token, exp: Math.floor(Date.now()/1000) + (+j.expires_in || 3600),
    uid: j.user && j.user.id, email: (j.user && j.user.email) || email, last: 0});
}
async function syncToken(){
  const s = syncSess(); if(!s) throw new Error('déconnecté');
  if(s.exp - 120 > Date.now()/1000) return s;
  try{
    const j = await syncApi('/auth/v1/token?grant_type=refresh_token', {method:'POST', anon:true, body:{refresh_token: s.rt}});
    syncKeep(j, s.email); const n = syncSess(); n.last = s.last; syncSetSess(n); return n;
  }catch(e){
    if(e.status >= 400 && e.status < 500){ syncSetSess(null); syncSetBase(null); syncErr = 'Session expirée : reconnecte-toi.'; syncDraw(); }
    throw e;
  }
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
    const s = await syncToken();
    const rows = await syncApi('/rest/v1/forge_data?select=data&user_id=eq.' + s.uid);
    const rem = rows && rows[0] ? rows[0].data : null;
    const loc = JSON.parse(JSON.stringify(S)), mt = S._mt;
    const merged = rem ? clean(syncMerge(syncGetBase(), loc, rem)) : loc;
    const txt = JSON.stringify(merged);
    if(!rem || txt !== JSON.stringify(rem))
      await syncApi('/rest/v1/forge_data?on_conflict=user_id', {method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
        body:{user_id: s.uid, data: merged, updated_at: new Date().toISOString()}});
    syncSetBase(merged);
    const n = syncSess(); if(n){ n.last = Date.now(); syncSetSess(n); }
    syncErr = '';
    if(txt !== JSON.stringify(loc)){
      if(S._mt !== mt || syncRunning()) syncLater(3000);      // modifié pendant l'échange : on refera un tour
      else { S = merged; try{ localStorage.setItem(LS, txt); }catch(e){} syncRedraw(); if(manual) toast('Données synchronisées'); }
    } else if(manual) toast('Déjà à jour');
  }catch(e){
    syncErr = navigator.onLine ? 'Synchro impossible : ' + e.message : '';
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
async function syncSend(){
  const v = (document.getElementById('sy-mail') || {}).value || '';
  const email = v.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ toast('Adresse e-mail invalide'); return; }
  if(!navigator.onLine){ toast('Connexion internet nécessaire'); return; }
  syncBusy = true; syncErr = ''; syncDraw();
  try{
    const back = /^https?:$/.test(location.protocol) ? '?redirect_to=' + encodeURIComponent(location.origin + location.pathname) : '';
    await syncApi('/auth/v1/otp' + back, {method:'POST', anon:true, body:{email, create_user:true}});
    syncMail = email; syncStep = 'code';
  }catch(e){ syncErr = e.status === 429 ? 'Trop de demandes : réessaie dans quelques minutes.' : 'Envoi impossible : ' + e.message; }
  finally{ syncBusy = false; syncDraw(); }
}
async function syncVerify(){
  const token = ((document.getElementById('sy-code') || {}).value || '').replace(/\D/g, '');
  if(token.length < 6){ toast('Entre le code reçu par e-mail'); return; }
  syncBusy = true; syncErr = ''; syncDraw();
  try{
    const j = await syncApi('/auth/v1/verify', {method:'POST', anon:true, body:{type:'email', email: syncMail, token}});
    syncKeep(j, syncMail); syncSetBase(null); syncStep = null;
    toast('Connecté'); setTimeout(() => syncNow(true), 0);
  }catch(e){ syncErr = 'Code refusé ou expiré.'; }
  finally{ syncBusy = false; syncDraw(); }
}
/* Lien reçu par e-mail : la session arrive dans l'adresse (#access_token=…). */
function syncFromLink(){
  if(!syncOn() || !/access_token=/.test(location.hash)) return;
  const p = new URLSearchParams(location.hash.slice(1));
  try{
    const u = JSON.parse(decodeURIComponent(escape(atob(p.get('access_token').split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))));
    syncKeep({access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), user:{id: u.sub, email: u.email}});
    syncSetBase(null); toast('Connecté');
  }catch(e){}
  history.replaceState(null, '', location.pathname + location.search);
}
function syncLogout(){ syncSetSess(null); syncSetBase(null); syncStep = null; syncErr = ''; syncDraw(); toast('Déconnecté : les données restent sur cet appareil'); }
async function syncDelete(){
  syncBusy = true; syncDraw();
  try{ await syncToken(); await syncApi('/rest/v1/rpc/forge_delete_me', {method:'POST', body:{}}); syncLogout(); toast('Compte et copie en ligne supprimés'); }
  catch(e){ syncBusy = false; syncDraw(); toast('Suppression impossible'); }
  finally{ syncBusy = false; }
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
    st.textContent = '#syncbox p{font-size:13px;color:var(--txt2);line-height:1.5;margin:0 0 10px}#syncbox .sy-in{width:100%;box-sizing:border-box;background:var(--surf);border:1px solid var(--line2);border-radius:11px;color:var(--txt);padding:12px;font-size:16px;margin-bottom:9px}#syncbox .sy-err{color:#e5484d}#syncbox .lnk{margin-top:8px}';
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
  } else if(syncStep === 'code'){
    box.innerHTML = `<p>Un e-mail a été envoyé à <b>${esc(syncMail)}</b>. Entre le code reçu, ou ouvre le lien sur cet appareil.</p>${err}
      <input class="sy-in" id="sy-code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="Code à 6 chiffres" aria-label="Code reçu par e-mail">
      <div class="row2"><button class="btn btn-acc btn-sm" onclick="syncVerify()"${dis}>Valider</button><button class="btn btn-gh btn-sm" onclick="syncStep=null;syncErr='';syncDraw()">Changer d'adresse</button></div>`;
  } else {
    box.innerHTML = `<p>Retrouve ton historique, tes favoris et tes progrès sur tous tes appareils. Sans compte, l'app marche comme avant.</p>${err}
      <input class="sy-in" id="sy-mail" type="email" autocomplete="email" placeholder="ton@email.fr" aria-label="Adresse e-mail" value="${esc(syncMail)}">
      <button class="btn btn-acc btn-sm" style="width:100%" onclick="syncSend()"${dis}>Recevoir un code de connexion</button>`;
  }
}

if(syncOn()){
  syncFromLink();
  addEventListener('online', () => { syncDraw(); syncNow(false); });
  addEventListener('offline', syncDraw);
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && syncSess()) syncLater(800); });
  setTimeout(() => { syncDraw(); if(syncSess()) syncNow(false); }, 0);
}
