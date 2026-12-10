/* ─────────── APPLI : installation guidée, rappels, hors ligne (src/pwa.js) ───────────
   Inséré par build.js avant l'INIT du moteur. Réglages : S.rem = {on, days:[0=lundi…], t:'18:30', notif}. */
const PWA = (() => {
  const ua = navigator.userAgent;
  const ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua), mobile = ios || android || /Mobi/.test(ua);
  const browser = /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Edg/.test(ua) ? 'edge'
    : /CriOS|Chrome/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'autre';
  const framed = (() => { try { return window.self !== window.top; } catch(e){ return true; } })();
  const web = /^https?:$/.test(location.protocol) && !framed;
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const canNotif = web && 'Notification' in window && 'serviceWorker' in navigator && (!ios || standalone());
  const DAYS = ['L','M','M','J','V','S','D'], DAYN = ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
  const ICAL = ['MO','TU','WE','TH','FR','SA','SU'];
  const SITE = 'https://sport-plus-six.vercel.app/';
  const OFF_MB = __OFFMB__;
  let bip = null, remTimer = 0, offBusy = false, permOk = false;
  const granted = () => canNotif && (permOk || Notification.permission === 'granted');

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); bip = e; refresh(); });
  addEventListener('appinstalled', () => { bip = null; S.inst = 1; save(); toast('FORGE est installée sur cet appareil'); refresh(); });
  addEventListener('offline', () => { toast('Hors ligne : tes séances continuent de marcher'); refresh(); });
  addEventListener('online', () => { toast('De retour en ligne'); refresh(); });

  const ic = {
    share: '<svg class="pw-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Partager"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>',
    dots: '<b class="pw-k">⋮</b>', plus: '<b class="pw-k">⊕</b>',
  };
  const css = `
.pw-card{display:flex;gap:12px;align-items:center;background:var(--surf);border:1px solid var(--line);border-radius:var(--r2);padding:14px;margin-top:11px}
.pw-card .pw-logo{width:44px;height:44px;border-radius:11px;flex:0 0 44px}
.pw-card h4{font-size:15px;font-weight:700;line-height:1.2}
.pw-card p{font-size:12.5px;color:var(--txt2);margin-top:2px}
.pw-sheet a.btn,a.btn{text-decoration:none}
.pw-card .btn{width:auto;flex:0 0 auto;padding:10px 14px}
.pw-x{color:var(--txt3);font-size:16px;padding:6px;flex:0 0 auto}
.pw-steps{counter-reset:s;margin:4px 0 14px}
.pw-steps li{list-style:none;counter-increment:s;display:flex;gap:12px;align-items:flex-start;padding:11px 0;border-bottom:1px solid var(--line);font-size:14px;line-height:1.45}
.pw-steps li:before{content:counter(s);flex:0 0 26px;height:26px;border-radius:50%;background:var(--acc);color:var(--acc-t);font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}
.pw-ic{width:19px;height:19px;vertical-align:-4px;color:var(--acc)}
.pw-k{display:inline-block;min-width:20px;text-align:center;color:var(--acc)}
.pw-perks{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 16px}
.pw-perks div{background:var(--surf);border:1px solid var(--line);border-radius:12px;padding:10px;font-size:12.5px;color:var(--txt2);line-height:1.35}
.pw-perks b{display:block;color:var(--txt);font-size:13.5px;margin-bottom:2px}
.pw-days{display:flex;gap:6px;margin-bottom:14px}
.pw-days .opt{flex:1;padding:11px 0;text-align:center;min-width:0}
.pw-time{width:100%;font:inherit;font-size:22px;font-weight:700;padding:12px 14px;border-radius:12px;background:var(--surf);color:var(--txt);border:1px solid var(--line2);margin-bottom:14px}
.pw-stat{font-size:12.5px;color:var(--txt2);line-height:1.5;margin:8px 0 0}
.pw-stat b{color:var(--txt)}
.pw-ok{color:var(--acc);font-weight:700}
.pw-bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin-top:9px}
.pw-bar i{display:block;height:100%;background:var(--acc);transition:width .3s}`;

  /* ── Installation ── */
  function installState(){
    if(standalone()) return 'app';
    if(framed) return 'framed';
    if(bip) return 'prompt';
    if(ios) return 'ios';
    if(android) return browser === 'firefox' ? 'android-ff' : browser === 'samsung' ? 'samsung' : 'android';
    if(browser === 'safari') return 'mac';
    if(browser === 'firefox') return 'desk-ff';
    return 'desk';
  }
  function steps(st){
    switch(st){
      case 'ios': return [
        `Touche ${ic.share} <b>Partager</b> : en bas de l'écran dans Safari (sur les iPhone récents, il est dans le menu <b>⋯</b>), en haut à droite dans Chrome.`,
        `Fais défiler et choisis <b>« Sur l'écran d'accueil »</b>.`,
        `Laisse « Ouvrir comme app web » activé, puis touche <b>Ajouter</b>. L'icône FORGE apparaît avec tes applis.`];
      case 'android': return [`Touche le menu ${ic.dots} en haut à droite de Chrome.`, `Choisis <b>« Installer l'application »</b> (ou « Ajouter à l'écran d'accueil »).`, `Confirme avec <b>Installer</b>.`];
      case 'android-ff': return [`Touche le menu ${ic.dots}.`, `Choisis <b>« Installer »</b> (ou « Ajouter à l'écran d'accueil »).`, `Confirme : l'icône FORGE apparaît sur ton écran d'accueil.`];
      case 'samsung': return [`Touche le menu <b class="pw-k">≡</b> en bas.`, `Choisis <b>« Ajouter la page à »</b> puis <b>« Écran d'accueil »</b>.`, `Confirme avec <b>Ajouter</b>.`];
      case 'mac': return [`Dans la barre des menus, ouvre <b>Fichier</b> (ou le bouton Partager).`, `Choisis <b>« Ajouter au Dock »</b>.`, `Confirme : FORGE s'ouvre dans sa propre fenêtre, depuis le Dock.`];
      case 'desk': return [`Clique sur l'icône d'installation ${ic.plus} au bout de la barre d'adresse.`, `Ou ouvre le menu ${ic.dots} puis <b>« Caster, enregistrer et partager » › « Installer la page »</b> (Edge : <b>« Applications » › « Installer ce site »</b>).`, `Confirme : FORGE s'ouvre dans sa propre fenêtre.`];
      default: return [];
    }
  }
  function openInstall(){
    const st = installState();
    const head = st === 'app' ? "C'est fait : tu utilises l'appli installée." : st === 'framed' ? "Ici, FORGE tourne dans une fenêtre intégrée : l'installation se fait depuis le site."
      : st === 'desk-ff' ? "Firefox sur ordinateur n'installe pas les applis web : ouvre FORGE dans Chrome, Edge ou Safari." : 'Trois gestes, sans passer par un magasin d\'applis.';
    $('#sheet').innerHTML = `<div class="grabber"></div>
      <div class="sheet-head"><div><h3>INSTALLER FORGE</h3><p>${head}</p></div>
        <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
      <div class="pw-perks">
        <div><b>Plein écran</b>Une icône, sans barre de navigateur.</div>
        <div><b>Hors ligne</b>Séances et visuels sans réseau.</div>
        <div><b>Rappels</b>Une alerte les jours d'entraînement.</div>
        <div><b>Rapide</b>Ouverture instantanée.</div>
      </div>
      ${st === 'prompt' ? `<button class="btn btn-acc" onclick="PWA.install()">INSTALLER MAINTENANT</button>` : ''}
      ${st === 'framed' ? `<a class="btn btn-acc" href="${SITE}" target="_blank" rel="noopener">OUVRIR LE SITE</a>` : ''}
      ${steps(st).length ? `<ol class="pw-steps">${steps(st).map(s => `<li><span>${s}</span></li>`).join('')}</ol>` : ''}
      ${st === 'app' ? `<button class="btn btn-acc" onclick="closeSheet();PWA.openRem()">RÉGLER MES RAPPELS</button>` : ''}
      <p class="setnote">Tes données restent sur l'appareil. ${st === 'ios' ? "Sur iPhone, l'appli installée garde ses propres données : si tu as déjà des séances dans Safari, exporte-les (Réglages › Sauvegarde) puis importe-les dans l'appli." : ''}</p>`;
    openSheet();
  }
  async function install(){
    if(!bip) return openInstall();
    bip.prompt();
    const r = await bip.userChoice.catch(() => null); bip = null;
    if(r && r.outcome === 'accepted'){ closeSheet(); S.inst = 1; save(); } else toast('Installation annulée');
    refresh();
  }
  function renderCard(){
    const box = $('#appcard'); if(!box) return;
    const st = installState(), show = web && !S.instHide && S.hist.length >= 1 && (st === 'prompt' || (mobile && st !== 'app'));
    box.innerHTML = show ? `<div class="pw-card"><img class="pw-logo" src="icon-192.png" alt="">
      <span style="flex:1;min-width:0"><h4>Installer l'appli</h4><p>Plein écran, hors ligne, rappels.</p></span>
      <button class="btn btn-acc btn-sm" onclick="PWA.install()">Installer</button>
      <button class="pw-x" onclick="S.instHide=1;save();PWA.refresh()" aria-label="Masquer">✕</button></div>` : '';
  }

  /* ── Rappels ── */
  const rem = () => S.rem || (S.rem = {on:false, days:(S.coach && S.coach.days || [0,2,4]).slice(), t:'18:30', notif:false});
  const nextStart = r => {
    const [h, m] = r.t.split(':').map(Number), d = new Date(); d.setSeconds(0, 0);
    for(let k = 0; k < 8; k++){ const x = new Date(d); x.setDate(d.getDate() + k); x.setHours(h, m);
      if(r.days.includes((x.getDay() + 6) % 7) && x > d) return x; }
    return null;
  };
  const sessMin = () => (S.coach && S.coach.min) || 30;
  const pad = n => String(n).padStart(2, '0');
  const stamp = d => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  function ics(){
    const r = rem(), d = nextStart(r), z = new Date();
    const utc = `${z.getUTCFullYear()}${pad(z.getUTCMonth()+1)}${pad(z.getUTCDate())}T${pad(z.getUTCHours())}${pad(z.getUTCMinutes())}00Z`;
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FORGE//Sport+//FR','CALSCALE:GREGORIAN','BEGIN:VEVENT',
      'UID:forge-rappel-' + Date.now() + '@forge', 'DTSTAMP:' + utc, 'DTSTART:' + stamp(d), 'DURATION:PT' + sessMin() + 'M',
      'RRULE:FREQ=WEEKLY;BYDAY=' + r.days.map(i => ICAL[i]).join(','), 'SUMMARY:Séance FORGE',
      'DESCRIPTION:Ta séance du jour t\'attend dans FORGE.', 'URL:' + (web ? location.origin + location.pathname : SITE),
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Séance FORGE','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n') + '\r\n';
  }
  function addCal(){
    const r = rem(); if(!r.days.length) return toast('Choisis au moins un jour');
    const data = ics();
    if(ios){ location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(data); }
    else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type:'text/calendar'}));
      a.download = 'forge-rappels.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    }
    toast('Ouvre le fichier pour l\'ajouter à ton agenda');
  }
  function gcalUrl(){
    const r = rem(), d = nextStart(r); if(!d) return '#';
    const e = new Date(d.getTime() + sessMin() * 6e4);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Séance FORGE') +
      '&dates=' + stamp(d) + '/' + stamp(e) + '&details=' + encodeURIComponent('Ta séance du jour t\'attend dans FORGE : ' + (web ? location.origin + '/' : SITE)) +
      '&recur=' + encodeURIComponent('RRULE:FREQ=WEEKLY;BYDAY=' + r.days.map(i => ICAL[i]).join(','));
  }
  const remText = r => !r.days.length ? 'aucun jour choisi' : (r.days.length === 7 ? 'tous les jours' : r.days.map(i => DAYN[i]).join(', ')) + ' à ' + r.t.replace(':', ' h ');
  const hasPeriodic = () => 'serviceWorker' in navigator && 'periodicSync' in ServiceWorkerRegistration.prototype;
  function notifNote(){
    if(!canNotif) return ios && web ? "Sur iPhone, les notifications demandent d'abord d'installer FORGE sur l'écran d'accueil. Le plus sûr reste l'agenda."
      : "Les notifications ne sont pas disponibles ici : utilise l'agenda.";
    if(!granted() && Notification.permission === 'denied') return 'Notifications bloquées pour ce site : réactive-les dans les réglages du navigateur.';
    if(ios) return "Sur iPhone, un site ne peut pas programmer d'alerte à l'avance : la notification arrive seulement si FORGE est ouverte au bon moment. Pour une alerte à heure fixe, ajoute le rappel à ton agenda.";
    if(hasPeriodic() && standalone()) return "Appli installée : Android vérifie l'heure du rappel en arrière-plan, plusieurs fois par jour. L'alerte peut arriver avec un peu de retard ; pour l'heure exacte, ajoute aussi l'agenda.";
    return "La notification s'affiche si FORGE est ouverte (même en arrière-plan). Pour être prévenu appli fermée, ajoute le rappel à ton agenda" + (android ? ' ou installe FORGE.' : '.');
  }
  function drawRem(){
    const r = rem();
    $('#sheet').innerHTML = `<div class="grabber"></div>
      <div class="sheet-head"><div><h3>RAPPELS</h3><p>Choisis tes jours et ton heure d'entraînement.</p></div>
        <button class="xbtn" onclick="closeSheet()" aria-label="Fermer">✕</button></div>
      <div class="optlab">Jours</div>
      <div class="pw-days">${DAYS.map((l, i) => `<button class="opt ${r.days.includes(i)?'on':''}" aria-label="${DAYN[i]}" onclick="PWA.day(${i})">${l}</button>`).join('')}</div>
      <div class="optlab">Heure</div>
      <input type="time" class="pw-time" value="${r.t}" onchange="PWA.time(this.value)" aria-label="Heure du rappel">
      <div class="optlab">Dans mon agenda · le plus fiable</div>
      <div class="row2"><button class="btn btn-acc btn-sm" onclick="PWA.addCal()">Agenda du téléphone</button>
        <a class="btn btn-gh btn-sm" href="${gcalUrl()}" target="_blank" rel="noopener">Google Agenda</a></div>
      <p class="pw-stat">Une alerte qui sonne même appli fermée, sur tous les appareils. Pour changer les jours, supprime l'ancien événement et ajoute le nouveau.</p>
      <div class="tog" style="margin-top:10px"><div><div class="tl">Notifications de l'appli</div><div class="td">Seulement si tu ne t'es pas encore entraîné ce jour-là</div></div>
        <div class="sw ${r.on && r.notif && granted() ? 'on' : ''}" role="switch" tabindex="0" onclick="PWA.notif()"></div></div>
      <p class="pw-stat">${notifNote()}</p>
      ${r.on && r.notif && granted() ? `<button class="btn btn-gh btn-sm" style="margin-top:10px" onclick="PWA.test()">Essayer une notification</button>` : ''}`;
  }
  function openRem(){ drawRem(); openSheet(); }
  function day(i){ const r = rem(); r.days = r.days.includes(i) ? r.days.filter(x => x !== i) : [...r.days, i].sort(); save(); syncRem(); drawRem(); }
  function time(v){ if(/^\d\d:\d\d$/.test(v)){ rem().t = v; save(); syncRem(); drawRem(); } }
  async function notif(){
    const r = rem();
    if(!canNotif) return toast(ios ? "Installe d'abord FORGE sur l'écran d'accueil" : 'Notifications indisponibles ici');
    if(r.on && r.notif){ r.notif = false; r.on = false; save(); await syncRem(); drawRem(); return toast('Notifications coupées'); }
    const p = granted() ? 'granted' : await Notification.requestPermission();
    if(p !== 'granted'){ drawRem(); return toast('Notifications refusées'); }
    permOk = true;
    r.notif = true; r.on = true; save(); await syncRem(); drawRem(); toast('Rappel : ' + remText(r));
  }
  async function test(){
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification('FORGE', {body:'Les rappels marchent. Prochain : ' + remText(rem()) + '.', icon:'icon-192.png', badge:'icon-192.png', tag:'forge-test', lang:'fr'});
  }
  /* Le service worker ne lit pas localStorage : on lui copie le programme dans le cache. */
  async function syncRem(){
    if(!web || !('caches' in window)) return;
    const r = rem(), on = !!(r.on && r.notif && granted());
    try{
      const c = await caches.open('forge-rem'), old = await c.match('rem.json').then(x => x && x.json()).catch(() => null);
      await c.put('rem.json', new Response(JSON.stringify({rem:{on, days:r.days, t:r.t}, last:S.hist[0] && S.hist[0].d, notified:old && old.notified,
        body: todayLine()})));
    }catch(e){}
    if('serviceWorker' in navigator && hasPeriodic()) navigator.serviceWorker.ready.then(reg =>
      on ? reg.periodicSync.register('forge-rappel', {minInterval: 36e5}).catch(() => {}) : reg.periodicSync.unregister('forge-rappel').catch(() => {}));
    armTimer(on);
  }
  function todayLine(){
    const p = S.tplan && typeof findPlan === 'function' && findPlan(S.tplan.id);
    return p ? 'Ton plan « ' + p.name + ' » continue aujourd\'hui.' : 'Ta séance du jour est prête : ' + LEVELS[S.level].n.toLowerCase() + ', ' + sessMin() + ' min.';
  }
  /* Appli ouverte (même en arrière-plan) : un minuteur jusqu'à la prochaine heure de rappel. */
  function armTimer(on){
    clearTimeout(remTimer); if(!on) return;
    const d = nextStart(rem()); if(!d) return;
    const ms = d - Date.now(); if(ms > 864e5) return;
    remTimer = setTimeout(() => navigator.serviceWorker.ready.then(reg => reg.active && reg.active.postMessage('forge-rappel')).then(() => setTimeout(() => armTimer(true), 6e4)), ms + 1000);
  }

  /* ── Hors ligne ── */
  function offList(){
    const set = new Set(['three/build/three.min.js','three/examples/js/loaders/GLTFLoader.js','three/examples/js/controls/OrbitControls.js','body.wasm']);
    if(window.__b3dSrc) set.add(window.__b3dSrc);
    EXERCISES.forEach(e => { e.img.forEach(u => set.add(u)); if(e.gv) set.add(e.gv); });
    return [...set].filter(u => !/^(data:|https?:)/.test(u));
  }
  async function offCount(){
    if(!('caches' in window)) return null;
    const c = await caches.open('forge-assets-v1'), have = new Set((await c.keys()).map(r => new URL(r.url).pathname));
    const list = offList(), base = new URL('.', location.href).pathname;
    return {have: list.filter(u => have.has(base + u)).length, n: list.length};
  }
  async function drawOff(){
    const box = $('#setoff'); if(!box) return;
    if(!web || !('serviceWorker' in navigator)){ box.innerHTML = '<p class="setnote">Le mode hors ligne marche sur le site installé, pas dans cette fenêtre.</p>'; return; }
    const k = await offCount(), all = k && k.have >= k.n, pct = k ? Math.round(100 * k.have / k.n) : 0;
    let est = ''; try{ const e = await navigator.storage.estimate(); est = ` · ${Math.round(e.usage / 1048576)} Mo utilisés`; }catch(e){}
    box.innerHTML = `<p class="pw-stat">${navigator.onLine ? '' : '<b>Hors ligne en ce moment.</b> '}L'appli, tes données et les visuels déjà vus marchent sans réseau.
        ${k ? `<br>Visuels et 3D enregistrés : <b>${k.have} / ${k.n}</b>${est}` : ''}</p>
      ${k ? `<div class="pw-bar"><i id="offbar" style="width:${pct}%"></i></div>` : ''}
      ${all ? '<p class="pw-stat pw-ok">✓ Tout est prêt pour s\'entraîner sans réseau.</p>'
        : `<button class="btn btn-gh btn-sm" style="margin-top:12px" id="offbtn" onclick="PWA.offline()" ${offBusy?'disabled':''}>Tout enregistrer pour le hors ligne (≈ ${OFF_MB} Mo)</button>`}`;
  }
  async function offline(){
    if(offBusy || !navigator.onLine) return toast(navigator.onLine ? 'Déjà en cours' : 'Connecte-toi pour télécharger');
    offBusy = true; if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const c = await caches.open('forge-assets-v1'), base = new URL('.', location.href);
    const have = new Set((await c.keys()).map(r => new URL(r.url).pathname)), list = offList().filter(u => !have.has(new URL(u, base).pathname));
    let done = 0, fail = 0, total = list.length, i = 0;
    const tick = () => { const b = $('#offbtn'); if(b) b.textContent = `Enregistrement… ${done} / ${total}`; const bar = $('#offbar'); if(bar) bar.style.width = Math.round(100 * done / Math.max(1, total)) + '%'; };
    tick();
    const worker = async () => { while(i < list.length){ const u = new URL(list[i++], base).href;
      try{ const r = await fetch(u); if(r.ok) await c.put(u, r); else fail++; }catch(e){ fail++; } done++; if(done % 5 === 0 || done === total) tick(); } };
    await Promise.all([1,2,3,4,5,6].map(worker));
    offBusy = false; toast(fail ? `${fail} fichiers non enregistrés : réessaie plus tard` : 'Tout est enregistré pour le hors ligne'); drawOff();
  }

  /* ── Réglages, accueil, raccourcis ── */
  function drawSettings(){
    const box = $('#setapp'); if(!box) return;
    const st = installState(), r = rem();
    box.innerHTML = `<button class="gencard" onclick="PWA.openInstall()"><span class="gi">📲</span>
        <span style="flex:1;min-width:0"><h4>${st === 'app' ? 'Appli installée ✓' : "Installer l'appli"}</h4><p>${st === 'app' ? 'Plein écran et hors ligne.' : mobile ? "Sur l'écran d'accueil, comme une appli." : 'Dans sa propre fenêtre, depuis le Dock ou le menu Démarrer.'}</p></span>
        <span style="color:var(--txt3);font-size:18px">›</span></button>
      <button class="gencard" style="margin-top:9px" onclick="PWA.openRem()"><span class="gi">⏰</span>
        <span style="flex:1;min-width:0"><h4>Rappels d'entraînement</h4><p>${r.on ? 'Notifications : ' + remText(r) : 'Agenda ou notifications, les jours de séance.'}</p></span>
        <span style="color:var(--txt3);font-size:18px">›</span></button>`;
    drawOff();
  }
  function refresh(){ renderCard(); drawSettings(); }
  function init(){
    if(!$('#pwcss')){ const s = document.createElement('style'); s.id = 'pwcss'; s.textContent = css; document.head.appendChild(s); }
    if(standalone() && !S.inst){ S.inst = 1; save(); }
    const rh = renderHome; renderHome = function(){ rh.apply(this, arguments); renderCard(); };
    const rs = renderSettings; renderSettings = function(){ rs.apply(this, arguments); drawSettings(); };
    refresh(); syncRem();
    document.addEventListener('visibilitychange', () => { if(document.hidden) syncRem(); });
    const go = new URLSearchParams(location.search).get('go');
    if(go){ const t = document.querySelector(`.tab[data-v="${go}"]`); if(t) t.click(); else if(go === 'rem') openRem();
      history.replaceState(null, '', location.pathname); }
  }
  const ui0 = window.uiInit;
  window.uiInit = function(){ if(ui0) ui0.apply(this, arguments); init(); };
  return {install, openInstall, openRem, addCal, day, time, notif, test, offline, refresh};
})();
