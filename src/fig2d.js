// Pictogrammes d'exercice (SVG, vue de profil) à partir du bloc "fig" d'un exercice.
// Repère : mètres, x vers l'avant (le personnage regarde à droite), y vers le haut, sol en y = 0.
// Angles en degrés : 0 = devant, 90 = haut, -90 = bas, 180 = derrière.
const L = { torso: .50, neck: .09, head: .105, uarm: .30, farm: .28, thigh: .44, shin: .44, foot: .15 };
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const at = (p, a, l) => [p[0] + Math.cos(rad(a)) * l, p[1] + Math.sin(rad(a)) * l];

// membre : [a1, a2] (angles absolus) ou {t:[x,y], b:±1} (cible, sens du pli)
function limb(root, spec, l1, l2) {
  if (Array.isArray(spec)) { const j = at(root, spec[0], l1); return [j, at(j, spec[1], l2)]; }
  const dx = spec.t[0] - root[0], dy = spec.t[1] - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-6), base = Math.atan2(dy, dx);
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const a1 = base + (spec.b || 1) * Math.acos(c), j = [root[0] + Math.cos(a1) * l1, root[1] + Math.sin(a1) * l1];
  return [j, at(j, deg(Math.atan2(spec.t[1] - j[1], spec.t[0] - j[0])), l2)];
}

function pose(p, front) {
  const hip = p.hip, sh = at(hip, p.torso, L.torso * (p.tl || 1));
  if (front) {   // vue de face : épaules et hanches écartées, membres [gauche de l'image, droite]
    const side = (q, w, i) => at(q, p.torso + (i ? -90 : 90), w);
    const nk = at(sh, p.torso, L.neck), hd = at(nk, p.torso + (p.neck || 0), L.head * .95);
    const arm = (p.arm || [[-100, -95], [-80, -85]]).map((s, i) => { const r = side(sh, .17, i); return [r, ...limb(r, s, L.uarm, L.farm)]; });
    const leg = (p.leg || [[-90, -90], [-90, -90]]).map((s, i) => {
      const r = side(hip, .09, i), [k, a] = limb(r, s, L.thigh * (p.ll || 1), L.shin * (p.ll || 1));
      const fa = Array.isArray(s) ? (s[2] ?? (i ? 0 : 180)) : (s.f ?? (i ? 0 : 180));
      return [r, k, a, at(a, fa, L.foot * .6)];
    });
    return { front: 1, hip, sh, hd, arm, leg, hold: p.hold, also: p.props || [], body: [side(sh, .17, 0), side(sh, .17, 1), side(hip, .11, 1), side(hip, .11, 0)] };
  }
  const nk = at(sh, p.torso + (p.neck || 0), L.neck), hd = at(nk, p.torso + (p.neck || 0), L.head * .95);
  const arm = (p.arm || [[-80, -80], [-100, -100]]).map(s => [sh, ...limb(sh, s, L.uarm, L.farm)]);
  const leg = (p.leg || [[-90, -90], [-90, -90]]).map(s => {
    const [k, a] = limb(hip, s, L.thigh, L.shin);
    const fa = Array.isArray(s) ? (s[2] ?? 0) : (s.f ?? 0);
    return [hip, k, a, at(a, fa, L.foot)];
  });
  return { hip, sh, hd, arm, leg, hold: p.hold, also: p.props || [] };
}

const C = { ink: '#1C2129', far: '#A7AEBA', acc: '#9FC200', prop: '#5B6472', ground: '#D9DDE3' };
function propPts(pr) {
  if (pr.bar) return [[pr.bar[0] - .25, pr.bar[1]], [pr.bar[0] + .25, pr.bar[1] + .02]];
  if (pr.box) return [[pr.box[0], 0], [pr.box[1], pr.box[2]]];
  if (pr.wall != null) return [[pr.wall, 0], [pr.wall + .04, 1.6]];
  if (pr.pbar) return [[pr.pbar[0] - .1, 0], [pr.pbar[0] + .1, pr.pbar[1]]];
  if (pr.hbar) return [[pr.hbar[0], pr.hbar[2]], [pr.hbar[1], pr.hbar[2] + .04]];
  if (pr.rings) return [[pr.rings[0], pr.rings[1]], [pr.rings[0], pr.rings[1] + .5]];
  return [];
}

function render(fig, k, box) {
  const P = pose(fig.f[k], fig.view === 'front');
  const [x0, y0, x1, y1] = box, W = 600, H = 400;
  const s = Math.min(W / (x1 - x0), H / (y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = H - (H - (y1 - y0) * s) / 2 + y0 * s;
  const X = p => (ox + p[0] * s).toFixed(1), Y = p => (oy - p[1] * s).toFixed(1);
  const pl = (pts, col, w, extra = '') => `<polyline points="${pts.map(p => X(p) + ',' + Y(p)).join(' ')}" fill="none" stroke="${col}" stroke-width="${(w * s).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const halo = (pts, w) => pl(pts, '#fff', w + .045);
  const o = [];
  const gy = Y([0, 0]);
  o.push(`<rect width="${W}" height="${H}" fill="#fff"/>`);
  if (fig.ground !== false) o.push(`<line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="${C.ground}" stroke-width="3"/>`);
  for (const pr of [...(fig.props || []), ...P.also]) {
    if (pr.box) o.push(`<rect x="${X([pr.box[0], 0])}" y="${Y([0, pr.box[2]])}" width="${((pr.box[1] - pr.box[0]) * s).toFixed(1)}" height="${(pr.box[2] * s).toFixed(1)}" rx="${(.02 * s).toFixed(1)}" fill="#E6E9EE" stroke="${C.prop}" stroke-width="3"/>`);
    if (pr.wall != null) o.push(`<rect x="${X([pr.wall, 0])}" y="0" width="${(.06 * s).toFixed(1)}" height="${gy}" fill="#E6E9EE" stroke="${C.prop}" stroke-width="3"/>`);
    if (pr.bar) o.push(pl([[pr.bar[0], pr.bar[1]], [pr.bar[0], 3]], C.prop, .025), `<circle cx="${X(pr.bar)}" cy="${Y(pr.bar)}" r="${(.035 * s).toFixed(1)}" fill="${C.prop}"/>`);
    if (pr.pbar) o.push(pl([[pr.pbar[0], pr.pbar[1]], [pr.pbar[0], 0]], C.prop, .03), `<circle cx="${X(pr.pbar)}" cy="${Y(pr.pbar)}" r="${(.035 * s).toFixed(1)}" fill="${C.prop}"/>`);
    if (pr.hbar) o.push(pl([[pr.hbar[0], 3], [pr.hbar[0], pr.hbar[2]], [pr.hbar[1], pr.hbar[2]], [pr.hbar[1], 3]], C.prop, .035));
    if (pr.rings) o.push(pl([[pr.rings[0], pr.rings[1] + .06], [pr.rings[0], 3]], C.prop, .012), `<circle cx="${X(pr.rings)}" cy="${Y(pr.rings)}" r="${(.06 * s).toFixed(1)}" fill="none" stroke="${C.prop}" stroke-width="${(.022 * s).toFixed(1)}"/>`);
    if (pr.line) o.push(pl(pr.line, C.acc, .02, ' stroke-dasharray="2 14"'));
  }
  const weight = (h) => {
    if (!P.hold) return;
    if (P.hold === 'kb') o.push(`<circle cx="${X([h[0], h[1] - .1])}" cy="${Y([h[0], h[1] - .1])}" r="${(.09 * s).toFixed(1)}" fill="${C.prop}"/>`, `<circle cx="${X(h)}" cy="${Y(h)}" r="${(.045 * s).toFixed(1)}" fill="none" stroke="${C.prop}" stroke-width="${(.025 * s).toFixed(1)}"/>`);
    if (P.hold === 'belt') o.push(`<circle cx="${X([P.hip[0] + .02, P.hip[1] - .22])}" cy="${Y([0, P.hip[1] - .22])}" r="${(.1 * s).toFixed(1)}" fill="${C.prop}"/>`);
  };
  if (P.front) {
    const poly = P.body.map(p => X(p) + ',' + Y(p)).join(' ');
    o.push(`<polygon points="${poly}" fill="${C.ink}" stroke="${C.ink}" stroke-width="${(.08 * s).toFixed(1)}" stroke-linejoin="round"/>`);
    if (!fig.f[k].noleg) for (const l of P.leg) o.push(pl(l, C.ink, .12));
    o.push(pl([P.sh, P.hd], C.ink, .08), `<circle cx="${X(P.hd)}" cy="${Y(P.hd)}" r="${(L.head * s).toFixed(1)}" fill="${C.ink}"/>`);
    for (const a of P.arm) o.push(halo(a, .1), pl(a, C.ink, .1));
    if (P.hold) weight(P.arm[0][2]);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${o.join('')}</svg>`;
  }
  // arrière-plan : bras et jambe du côté opposé
  o.push(pl(P.leg[1], C.far, .11), pl(P.arm[1], C.far, .095));
  // tronc, tête
  o.push(halo([P.hip, P.sh], .17), pl([P.hip, P.sh], C.ink, .17));
  o.push(`<circle cx="${X(P.hd)}" cy="${Y(P.hd)}" r="${(L.head * s).toFixed(1)}" fill="${C.ink}" stroke="#fff" stroke-width="${(.02 * s).toFixed(1)}"/>`);
  o.push(halo(P.leg[0], .12), pl(P.leg[0], C.ink, .12));
  o.push(halo(P.arm[0], .1), pl(P.arm[0], C.ink, .1));
  if (P.hold === 'belt') weight();
  else if (P.hold) weight(P.arm[0][2]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${o.join('')}</svg>`;
}

// cadre commun aux deux images, pour que le mouvement reste en place
function frame(fig) {
  const pts = [];
  for (const f of fig.f) {
    const P = pose(f, fig.view === 'front');
    pts.push(P.hip, P.sh, [P.hd[0] - L.head, P.hd[1] + L.head], [P.hd[0] + L.head, P.hd[1] - L.head], ...P.arm.flat(), ...(f.noleg ? [] : P.leg.flat()));
    for (const pr of P.also) pts.push(...propPts(pr));
  }
  for (const pr of fig.props || []) pts.push(...propPts(pr));
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]).concat(0);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = .16; x0 -= pad; x1 += pad; y0 -= .08; y1 += pad;
  // au moins un format 3:2 sans trop de vide
  if (x1 - x0 < 2) { const d = (2 - x1 + x0) / 2; x0 -= d; x1 += d; }
  const w = x1 - x0, h = y1 - y0;
  if (w / h < 1.5) { const d = (h * 1.5 - w) / 2; x0 -= d; x1 += d; }
  return [x0, y0, x1, y1];
}

function figSvgs(fig) { const b = frame(fig); return fig.f.map((_, k) => render(fig, k, b)); }
if (typeof module !== 'undefined') module.exports = { figSvgs };
