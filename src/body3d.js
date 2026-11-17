/* ═══════════════════════════════════════════════════════════
   Body3D — mannequin anatomique animé en 3D temps réel.
   Anatomie : Écorché (Charleeh), BodyParts3D, Z-Anatomy — CC BY-SA 4.0.
   Le mouvement est calculé : mains et pieds sont fixés à leurs appuis,
   les articulations sont résolues par cinématique inverse à chaque image.
   ═══════════════════════════════════════════════════════════ */
window.Body3D = (() => {
  const DEG = Math.PI / 180;
  const C = (hex) => new window.THREE.Color(hex).convertSRGBToLinear();
  const COL = { rest: 0xd6d3cf, bone: 0xece8dc, prim: 0xe0281e, sec: 0xee8a6c, ink: 0x1d1a18, skin: 0xe6cdb8, cloth: 0x23262b, hair: 0x2a2522 };
  const SHORTS = ['abs', 'obliques', 'glutes', 'hipflex', 'adductors', 'quads', 'hams', 'lowerback', 'skeleton'];
  const INK = 0.0028;                       // épaisseur du contour, en mètres

  /* Mouvements, par identifiant d'exercice. Remplis par l'app à partir du bloc "move3d"
     de chaque exercices/<id>.json : le moteur ne connaît aucun exercice. */
  const MOVES = {};

  function create(container, glbUrl, opts) {
    const T = window.THREE; opts = opts || {};
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opts.capture });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(28, 1, 0.1, 30);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a8f99, 0.62));
    const key = new T.DirectionalLight(0xffffff, 0.62); key.position.set(2.5, 4, 3); scene.add(key); scene.add(key.target);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 12 });

    /* sol clair : un disque à peine marqué, et l'ombre portée du corps */
    const floor = new T.Mesh(new T.CircleGeometry(1.6, 64), new T.MeshBasicMaterial({ color: C(0xe3dfd9), toneMapped: false }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const ring = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShadowMaterial({ opacity: 0.3 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.001; ring.receiveShadow = true; scene.add(ring);
    const bar = new T.Mesh(new T.CylinderGeometry(0.017, 0.017, 1.25, 20), new T.MeshStandardMaterial({ color: C(0x9aa3ad), metalness: 0.7, roughness: 0.35 }));
    bar.rotation.z = Math.PI / 2; bar.visible = false; scene.add(bar);

    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.addEventListener('start', () => { st.touched = true; });
    controls.minDistance = 1.2; controls.maxDistance = 7; controls.maxPolarAngle = Math.PI * 0.56;

    const st = { ex: null, t0: performance.now(), paused: false, frozen: null, raf: 0, dead: false, ready: false };
    const B = {}, mats = {}, props = [];
    let REST, TIPS, BEND, PALM;
    const V = (a) => new T.Vector3(a[0], a[1], a[2]);

    function resize() {
      const w = container.clientWidth || 300, h = container.clientHeight || 300;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      if (st.ready && st.ex && !st.touched) fit();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(container);

    /* ---------- outils de pose ---------- */
    const q1 = new T.Quaternion(), m1 = new T.Matrix4(), m2 = new T.Matrix4();
    function setWorldQuat(bone, qw) {
      bone.parent.getWorldQuaternion(q1); bone.quaternion.copy(q1.invert().multiply(qw)); bone.updateMatrixWorld(true);
    }
    /* Rotation qui amène le repère de repos (direction d0, pliure b0) sur le repère posé (d, b). */
    function frameQuat(d0, b0, d, b) {
      const basis = (dir, bn, m) => {
        const x = dir.clone().normalize();
        const y = bn.clone().addScaledVector(x, -bn.dot(x)).normalize();
        return m.makeBasis(x, y, new T.Vector3().crossVectors(x, y));
      };
      basis(d0, b0, m1); basis(d, b, m2);
      return new T.Quaternion().setFromRotationMatrix(m2.multiply(m1.transpose()));
    }
    const wpos = (n) => B[n].getWorldPosition(new T.Vector3());
    const rot = (n, x, y, z) => { B[n].rotation.set((x || 0) * DEG, (y || 0) * DEG, (z || 0) * DEG); };

    /* Cinématique inverse à deux segments : épaule→coude→poignet ou hanche→genou→cheville. */
    function ik(limb, s, target, pole) {
      const [u, l, e] = limb === 'arm' ? ['uarm.' + s, 'farm.' + s, 'hand.' + s] : ['thigh.' + s, 'shin.' + s, 'foot.' + s];
      const r = (n) => V(REST[n]);
      const d0u = r(l).sub(r(u)), d0l = r(e).sub(r(l)), L1 = d0u.length(), L2 = d0l.length();
      const b0 = V(BEND[limb + '.' + s]);
      B[u].updateMatrixWorld(true);
      const S = wpos(u), dir = target.clone().sub(S);
      const d = Math.min(Math.max(dir.length(), Math.abs(L1 - L2) + 1e-3), (L1 + L2) * 0.999);
      const n = dir.normalize();
      const bend = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
      const E = S.clone().addScaledVector(n, a).addScaledVector(bend, h);
      const end = S.clone().addScaledVector(n, d);
      setWorldQuat(B[u], frameQuat(d0u, b0, E.clone().sub(S), bend));
      setWorldQuat(B[l], frameQuat(d0l, b0, end.sub(E), bend));
    }
    /* Oriente la main : doigts vers `fingers`, paume vers `palmTo`. */
    function hand(s, fingers, palmTo) {
      const d0 = V(TIPS['hand.' + s]).sub(V(REST['hand.' + s]));
      const p0 = new T.Vector3(s === 'L' ? PALM.L[0] : -PALM.L[0], PALM.L[1], PALM.L[2]);
      setWorldQuat(B['hand.' + s], frameQuat(d0, p0, fingers, palmTo));
    }
    const flat = (n) => setWorldQuat(B[n], new T.Quaternion());
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = (x) => x * x * (3 - 2 * x);
    function resetPose() {
      for (const n in B) { B[n].quaternion.identity(); B[n].position.copy(B[n].userData.p0); }
      B.root.updateMatrixWorld(true);
    }

    /* ---------- interprète des mouvements décrits en JSON ---------- */
    /* Une valeur est fixe (nombre ou [x,y,z]) ou animée ([début, fin]). Les x sont donnés pour le côté gauche. */
    const num = (v, t) => Array.isArray(v) ? lerp(v[0], v[1], t) : v;
    const vec = (v, t, sg) => {
      const a = Array.isArray(v[0]) ? [0, 1, 2].map(i => lerp(v[0][i], v[1][i], t)) : v;
      return new T.Vector3(a[0] * (sg || 1), a[1], a[2]);
    };
    const each = (fn) => { fn('L', 1); fn('R', -1); };

    /* Place le bassin puis applique les rotations.
       offset : le bassin se déplace depuis sa position de repos.
       pivot  : corps gainé qui pivote sur l'avant du pied, épaules à la hauteur demandée.
       hang   : corps suspendu sous la barre, bras tendus au départ, épaules à `top` de la barre à la fin. */
    function solveRoot(def, t) {
      const r = def.root || {}, R = V(REST.root);
      if (r.mode === 'pivot') {
        const ball = V(REST['toe.L']); ball.x = 0;
        const sh = V(REST['uarm.L']); sh.x = 0;
        const rel = sh.sub(ball), lift = r.lift == null ? 0.02 : r.lift;
        const phi = Math.acos(Math.min(Math.max((num(r.height, t) - lift) / rel.length(), -1), 1)) - Math.atan2(rel.z, rel.y);
        const p = R.sub(ball).applyAxisAngle(new T.Vector3(1, 0, 0), phi); p.y += lift;
        B.root.position.copy(p); B.root.rotation.set(phi, 0, 0);
      } else if (r.mode === 'hang') B.root.position.set(0, R.y, 0);
      else { const m = vec(r.move || [0, 0, 0], t); B.root.position.set(m.x, R.y + m.y, R.z + m.z); }
      for (const n in def.rot || {}) {
        if (n === 'root' && r.mode === 'pivot') continue;
        const a = vec(def.rot[n], t);
        if (B[n]) rot(n, a.x, a.y, a.z); else each((s, sg) => rot(n + '.' + s, a.x, a.y * sg, a.z * sg));
      }
      B.root.updateMatrixWorld(true);
      if (r.mode === 'hang') {
        const armLen = V(REST['farm.L']).sub(V(REST['uarm.L'])).length() + V(REST['hand.L']).sub(V(REST['farm.L'])).length();
        const sh0 = wpos('uarm.L'), dx = r.grip - sh0.x;
        const hangDrop = Math.sqrt(Math.max(Math.pow(armLen * 0.985, 2) - dx * dx, 0.01));
        B.root.position.y += (def.bar - lerp(hangDrop, r.top, t)) - sh0.y;
        B.root.position.z = -sh0.z + num(r.z || 0, t);
        B.root.updateMatrixWorld(true);
      }
    }

    /* Pose complète à l'instant t ∈ [0,1] : bassin, puis appuis (cinématique inverse), pieds à plat, mains. */
    function pose(t) {
      const def = MOVES[st.ex];
      if (!st.start) {                       // repère "start" : épaule et hanche au début du mouvement, centrées
        solveRoot(def, 0);
        st.start = { arm: wpos('uarm.L').setX(0), leg: wpos('thigh.L').setX(0) };
        resetPose();
        for (const p of def.props || []) {      // supports posés au sol : { size:[l,h,p], from, at:[x,z] }
          const m = new T.Mesh(new T.BoxGeometry(p.size[0], p.size[1], p.size[2]), new T.MeshStandardMaterial({ color: C(0x9aa1ab), roughness: 0.85 }));
          m.castShadow = m.receiveShadow = true;
          const o = p.from === 'start' ? st.start.arm : new T.Vector3();
          m.position.set(o.x + p.at[0], p.size[1] / 2, o.z + p.at[1]); scene.add(m); props.push(m);
        }
      }
      solveRoot(def, t);
      for (const k of def.ik || []) each((s, sg) => {
        const arm = k.limb === 'arm', top = (arm ? 'uarm.' : 'thigh.') + s, end = (arm ? 'hand.' : 'foot.') + s;
        const base = k.from === 'rest' ? V(REST[end]) : k.from === 'joint' ? wpos(top)
          : k.from === 'start' ? st.start[k.limb].clone() : new T.Vector3(0, k.from === 'bar' ? def.bar : 0, 0);
        ik(k.limb, s, base.add(vec(k.to, t, sg)), vec(k.pole, t, sg));
      });
      for (const n of def.flat || []) each((s) => flat(n + '.' + s));
      if (def.hand) each((s, sg) => hand(s, vec(def.hand.fingers, t, sg), vec(def.hand.palm, t, sg)));
    }

    /* ---------- rendu façon illustration ---------- */
    /* Ombrage à l'encre : la surface fonce quand elle se dérobe au regard. Short et cheveux sont peints
       d'après la position de repos, donc ils suivent le corps. */
    /* Les positions du corps sont des entiers : leur échelle en mètres est dans la matrice de liaison. */
    const unit = (mesh) => mesh.isSkinnedMesh ? mesh.skeleton.boneInverses[0].getMaxScaleOnAxis() * mesh.matrixWorld.getMaxScaleOnAxis() : 1;
    const v3 = (hex) => { const c = C(hex); return 'vec3(' + c.r.toFixed(4) + ',' + c.g.toFixed(4) + ',' + c.b.toFixed(4) + ')'; };
    /* Le crâne et les muscles du visage sont masqués : la tête avec peau (HEAD3D) les remplace. */
    const hide = (grp) => grp === 'skeleton' || grp === 'face' ? 'if (vRest.y + 0.42 * vRest.z > 1.50) discard;\n' : '';
    function illustrate(mat, mesh, grp) {
      const rest = unit(mesh).toFixed(6);
      let paint = hide(grp);
      if (grp === 'head' || grp === 'eyes') paint += facePaint(grp);
      else paint += 'diffuseColor.rgb *= ' + (grp === 'skeleton' ? '1.45' : '2.0') + ';\n';   // la nuance stockée est sombre : on l'éclaircit
      if (SHORTS.includes(grp)) paint += 'if (vRest.y > 0.735 && vRest.y < 0.995 && abs(vRest.x) < 0.215) diffuseColor.rgb = mix(' + v3(COL.cloth) + ', diffuseColor.rgb, 0.2);\n';
      mat.customProgramCacheKey = () => paint;      // sinon three réutilise le même programme pour tous les groupes
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position * ' + rest + ';');
        sh.fragmentShader = 'varying vec3 vRest;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + paint)
          .replace('#include <tonemapping_fragment>', 'float nv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);\n'
            + 'gl_FragColor.rgb *= mix(0.38, 1.0, pow(nv, 0.7));\n#include <tonemapping_fragment>');
      };
    }
    /* Contour : une coque sombre un peu plus grosse que la forme, dont on ne voit que l'intérieur. */
    function outline(mesh, grp) {
      const mat = new T.MeshBasicMaterial({ color: C(COL.ink), side: T.BackSide, toneMapped: false });
      const u = unit(mesh), k = (INK / u).toFixed(4), cut = hide(grp);
      mat.customProgramCacheKey = () => k + cut;
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying vec3 vRest;\n' + sh.vertexShader
          .replace('#include <begin_vertex>', 'vRest = position * ' + u.toFixed(6) + ';\nvec3 transformed = position + normalize(normal) * ' + k + ';');
        sh.fragmentShader = 'varying vec3 vRest;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + cut);
      };
      if (!mesh.isSkinnedMesh) { mesh.add(new T.Mesh(mesh.geometry, mat)); return; }
      const hull = new T.SkinnedMesh(mesh.geometry, mat);
      hull.bind(mesh.skeleton, mesh.bindMatrix); hull.frustumCulled = false; mesh.parent.add(hull);
      hull.position.copy(mesh.position); hull.quaternion.copy(mesh.quaternion); hull.scale.copy(mesh.scale);
    }
    /* ---------- tête : peau, yeux, cils, cheveux ---------- */
    /* Tout est peint d'après les repères du visage (œil gauche, lèvres) fournis par HEAD3D. */
    const f5 = (x) => x.toFixed(5);
    function facePaint(grp) {
      const E = window.HEAD3D.eye, L = window.HEAD3D.lip;
      const q = 'vec3 q = vec3(abs(vRest.x) - ' + f5(E[0]) + ', vRest.y - ' + f5(E[1]) + ', vRest.z - ' + f5(E[2]) + ');';
      if (grp === 'eyes') return [q,
        'float d = length(q.xy);',
        'if (q.z > ' + f5(E[3] * 0.4) + ') {',
        '  vec3 iris = mix(' + v3(0x8a6a3a) + ', ' + v3(0x3d2a17) + ', smoothstep(0.0030, 0.0064, d));',
        '  if (d < 0.0068) diffuseColor.rgb = d < 0.0027 ? vec3(0.004) : iris;',
        '  float hx = vRest.x - sign(vRest.x) * ' + f5(E[0]) + ' - 0.0024;',
        '  if (length(vec2(hx, q.y - 0.0026)) < 0.0012) diffuseColor.rgb = vec3(1.0);',      // reflet
        '}', ''].join('\n');
      return [q,
        // barbe de trois jours : bas du visage un peu plus sombre
        'float jaw = smoothstep(-0.040, -0.062, q.y) * smoothstep(-0.085, -0.045, q.z);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.80, 0.84), jaw);',
        // lèvres
        'vec2 lp = vec2(vRest.x / 0.027, (vRest.y - ' + f5(L[1]) + ') / 0.0095);',
        'float lips = (1.0 - smoothstep(0.7, 1.0, length(lp))) * step(' + f5(L[2] - 0.03) + ', vRest.z);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, ' + v3(0xb5756a) + ', lips * 0.6);',
        // sourcils : un arc qui s'affine vers la tempe
        'float bx = q.x / 0.026;',
        'float by = q.y - 0.0300 + 0.0045 * bx * bx - 0.0010 * bx;',
        'float bw = 0.0046 * (1.0 - 0.5 * smoothstep(0.0, 1.0, bx));',
        'float brow = (1.0 - smoothstep(bw * 0.55, bw, abs(by))) * step(abs(bx), 1.0) * step(-0.04, q.z);',
        'diffuseColor.rgb = mix(diffuseColor.rgb, ' + v3(COL.hair) + ', brow * 0.92);',
        // cuir chevelu sous les cheveux
        'diffuseColor.rgb = mix(diffuseColor.rgb, ' + v3(COL.hair) + ', smoothstep(0.066, 0.074, q.y - 0.5 * q.z));',
        ''].join('\n');
    }
    const sstep = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
    /* Cheveux : la surface du crâne est répétée en couches de plus en plus hautes ; chaque couche ne garde
       que des points, qui s'empilent en mèches. Court sur les côtés, plus long et coiffé vers l'avant sur le dessus. */
    function addHair(geo) {
      const E = window.HEAD3D.eye, LAYERS = 26;
      const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index.array;
      const len = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) {
        const qy = P.getY(i) - E[1], qz = P.getZ(i) - E[2];
        len[i] = sstep(0.066, 0.080, qy - 0.5 * qz) * (0.006 + 0.030 * sstep(0.072, 0.104, qy));
      }
      const tri = []; for (let i = 0; i < I.length; i += 3) if (len[I[i]] + len[I[i + 1]] + len[I[i + 2]] > 0) tri.push(I[i], I[i + 1], I[i + 2]);
      const n = tri.length, pos = new Float32Array(n * 3 * LAYERS), nor = new Float32Array(n * 3 * LAYERS), hl = new Float32Array(n * 2 * LAYERS);
      for (let l = 0, o = 0, h = 0; l < LAYERS; l++) for (const v of tri) {
        pos[o] = P.getX(v); pos[o + 1] = P.getY(v); pos[o + 2] = P.getZ(v);
        nor[o] = N.getX(v); nor[o + 1] = N.getY(v); nor[o + 2] = N.getZ(v); o += 3;
        hl[h++] = l / (LAYERS - 1); hl[h++] = len[v];
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aHL', new T.BufferAttribute(hl, 2));
      const mat = new T.ShaderMaterial({
        uniforms: { uDark: { value: C(0x17110d) }, uTip: { value: C(0x7a5f45) } },
        vertexShader: [
          'attribute vec2 aHL; varying vec3 vRoot; varying vec2 vHL; varying float vUp;',
          'void main() {',
          '  vRoot = position; vHL = aHL; vUp = normal.y;',
          '  float top = smoothstep(0.012, 0.026, aHL.y), h = aHL.x;',
          '  vec3 comb = mix(vec3(0.0, -0.55, -0.25), vec3(0.0, 0.10, 0.75), top);',     // côtés plaqués vers le bas, dessus coiffé vers l'avant
          '  vec3 p = position + (normal * h + comb * h * h) * aHL.y;',
          '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
          '}'].join('\n'),
        fragmentShader: [
          'uniform vec3 uDark, uTip; varying vec3 vRoot; varying vec2 vHL; varying float vUp;',
          'float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
          'void main() {',
          '  if (vHL.y < 0.0006) discard;',
          '  vec3 c = vRoot * 820.0, id = floor(c), f = fract(c) - 0.5;',
          '  float rnd = hash(id), h = vHL.x;',
          '  f += (vec3(hash(id + 1.3), hash(id + 2.7), hash(id + 5.1)) - 0.5) * 0.5;',
          '  if (h > 0.03 && (length(f) > 0.48 * (1.0 - 0.6 * h) || rnd < h * 0.3)) discard;',
          '  vec3 col = mix(uDark, uTip, h * h * (0.55 + 0.6 * hash(id + 9.1))) * (0.8 + 0.3 * max(vUp, 0.0));',
          '  gl_FragColor = vec4(col, 1.0);',
          '  #include <encodings_fragment>',
          '}'].join('\n'),
      });
      const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
    }
    /* Maillages rigides accrochés à l'os de la tête. */
    function addHead() {
      const H = window.HEAD3D; if (!H) return;
      const bytes = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
      const geo = (d) => {
        const p = new Int16Array(bytes(d.p)), f = new Float32Array(p.length);
        for (let i = 0; i < p.length; i++) f[i] = p[i] * H.unit;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.i)), 1));
        g.computeVertexNormals(); return g;
      };
      const put = (m) => { m.frustumCulled = false; scene.add(m); B.head.attach(m); return m; };
      for (const [grp, key, col] of [['head', 'skin', COL.skin], ['eyes', 'eyes', 0xf2efea]]) {
        const m = new T.Mesh(geo(H[key]), new T.MeshStandardMaterial({ color: C(col), roughness: grp === 'eyes' ? 0.25 : 0.7, metalness: 0 }));
        m.castShadow = m.receiveShadow = true; illustrate(m.material, m, grp); put(m);
        if (grp === 'head') { outline(m, grp); put(addHair(m.geometry)); }
      }
      put(new T.Mesh(geo(H.lashes), new T.MeshBasicMaterial({ color: C(COL.ink), side: T.DoubleSide, toneMapped: false })));
    }

    function applyHighlight(ex, effort) {
      const cfg = MOVES[ex];
      for (const g in mats) {
        if (g === 'skeleton') continue;
        const m = mats[g], p = cfg.prim.includes(g), s2 = cfg.sec.includes(g);
        m.color.copy(C(p ? COL.prim : s2 ? COL.sec : COL.rest));
        m.emissive.copy(C(p ? 0x8a130a : s2 ? 0x5a2412 : 0x000000));
        m.emissiveIntensity = p ? 0.15 + 0.55 * effort : s2 ? 0.08 + 0.25 * effort : 0;
      }
    }

    function frame(now) {
      if (st.dead) return;
      st.raf = requestAnimationFrame(frame);
      if (!st.ready || !st.ex || st.sleep) return;
      const cfg = MOVES[st.ex];
      let t;
      if (st.frozen != null) t = st.frozen;
      else {
        if (st.paused) { st.t0 += now - (st.last || now); }
        const ph = (((now - st.t0) / 1000) % cfg.dur) / cfg.dur;       // 0→1 : descente/effort, puis retour
        t = ease(ph < 0.5 ? ph * 2 : 2 - ph * 2);
      }
      st.last = now;
      resetPose(); pose(t);
      B.root.updateMatrixWorld(true);
      applyHighlight(st.ex, t);
      controls.update(); renderer.render(scene, camera);
    }

    /* Cadre le mouvement entier : on mesure l'enveloppe des articulations sur toute la répétition. */
    function fit() {
      if (!st.ready || !st.ex) return;
      const box = new T.Box3();
      for (const t of [0, 0.5, 1]) { resetPose(); pose(t); B.root.updateMatrixWorld(true); for (const n in B) box.expandByPoint(wpos(n)); }
      for (const m of props) box.expandByObject(m);
      box.expandByScalar(0.16);
      const c = box.getCenter(new T.Vector3()), r = box.getSize(new T.Vector3()).length() / 2;
      const fv = camera.fov * DEG / 2, fh = Math.atan(Math.tan(fv) * camera.aspect);
      const d = r / Math.sin(Math.min(fv, fh)) * 0.86;
      controls.target.copy(c); camera.position.copy(c).addScaledVector(st.dirv, d); controls.update();
    }

    const api = {
      has: (ex) => !!MOVES[ex],
      set(ex) {
        if (!MOVES[ex]) return false;
        st.ex = ex; st.t0 = performance.now(); st.touched = false; st.start = null;
        for (const m of props.splice(0)) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
        const c = MOVES[ex];
        st.dirv = new T.Vector3(c.cam[0] - c.look[0], c.cam[1] - c.look[1], c.cam[2] - c.look[2]).normalize();
        fit();
        bar.visible = !!c.bar; if (c.bar) bar.position.set(0, c.bar, 0);
        floor.position.z = ring.position.z = c.floor || 0;
        key.target.position.set(0, 0, c.floor || 0); key.position.set(2.5, 4, 3 + (c.floor || 0));
        return true;
      },
      pause(p) { st.paused = !!p; },
      sleep(z) { st.sleep = !!z; },
      resize,
      view(pos, look) { st.touched = true; camera.position.set(pos[0], pos[1], pos[2]); controls.target.set(look[0], look[1], look[2]); controls.update(); },
      freeze(t) { st.frozen = t; },
      dispose() {
        st.dead = true; cancelAnimationFrame(st.raf); if (ro) ro.disconnect(); controls.dispose();
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        renderer.dispose(); renderer.domElement.remove();
      },
      ready: null,
    };

    api.ready = new Promise((resolve, reject) => {
      new T.GLTFLoader().load(glbUrl, (g) => {
        if (st.dead) return;
        const ud = g.scene.userData; REST = ud.rest; TIPS = ud.tips; BEND = ud.bend; PALM = ud.palm;
        scene.add(g.scene); scene.updateMatrixWorld(true);
        const skins = [];
        g.scene.traverse(o => {
          if (o.isBone) { const key = Object.keys(REST).find(k => k.replace('.', '') === o.name) || o.name; o.userData.key = key; o.userData.p0 = o.position.clone(); B[key] = o; }
          if (o.isSkinnedMesh) {
            const grp = (o.userData && o.userData.group) || o.name.replace(/^m_/, '');
            o.frustumCulled = false;
            o.material = mats[grp] = new T.MeshStandardMaterial({
              color: C(grp === 'skeleton' ? COL.bone : COL.rest), vertexColors: true,
              roughness: grp === 'skeleton' ? 0.8 : 0.62, metalness: 0,
            });
            o.castShadow = o.receiveShadow = true; o.userData.grp = grp; illustrate(o.material, o, grp); skins.push(o);
          }
        });
        skins.forEach(o => outline(o, o.userData.grp)); addHead();
        st.ready = true; resize(); resolve(api);
      }, undefined, reject);
    });
    resize(); st.raf = requestAnimationFrame(frame);
    return api;
  }
  return { create, MOVES };
})();
