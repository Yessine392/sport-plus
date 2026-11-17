# -*- coding: utf-8 -*-
"""Fabrique un mannequin anatomique anime pour le web a partir de l'ecorche
(Charleeh/ecorche, CC BY-SA 4.0, derive de BodyParts3D et Z-Anatomy).

Entree : ecorche.glb (634 maillages statiques nommes).
Sortie : body.glb — squelette d'animation (21 articulations), muscles regroupes
par groupe musculaire, poids de deformation calcules, maillages alleges.

Usage : build_body.py ecorche.glb body.glb [ratio_conserve]
"""
import json, struct, sys, re
import numpy as np
import fast_simplification
from scipy.spatial import cKDTree

SRC, OUT = sys.argv[1], sys.argv[2]
KEEP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.30

# ------------------------------------------------------------------ lecture
raw = open(SRC, 'rb').read()
jlen = struct.unpack('<I', raw[12:16])[0]
G = json.loads(raw[20:20 + jlen])
BIN = raw[20 + jlen + 8:]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = G['accessors'][i]; bv = G['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', dt.itemsize * n)
    if stride == dt.itemsize * n:
        return np.frombuffer(BIN, dt, a['count'] * n, off).reshape(a['count'], n)
    out = np.empty((a['count'], n), dt)
    for k in range(a['count']):
        out[k] = np.frombuffer(BIN, dt, n, off + k * stride)
    return out

SCALE = 1e-4
ST = []   # structures : name, layer, side, V (m), F, C (luminance 0..1)
for nd in G['nodes']:
    if 'mesh' not in nd: continue
    pr = G['meshes'][nd['mesh']]['primitives'][0]
    V = acc(pr['attributes']['POSITION']).astype(np.float64) * SCALE
    F = acc(pr['indices']).reshape(-1, 3).astype(np.int64)
    C = acc(pr['attributes']['COLOR_0']).astype(np.float64)[:, :3] / 255.0 if 'COLOR_0' in pr['attributes'] else np.ones((len(V), 3))
    ex = nd.get('extras', {})
    ST.append(dict(name=nd['name'], low=nd['name'].lower(), layer=ex.get('layer'), side=ex.get('side'), V=V, F=F, C=C))
BY = {s['name']: s for s in ST}
print('structures', len(ST), 'triangles', sum(len(s['F']) for s in ST))

# ------------------------------------------------------------ articulations
def part(name, lo, hi, axis=1):
    """Centre des sommets situes entre lo et hi (fractions) le long d'un axe."""
    V = BY[name]['V']; a = V[:, axis]; t = (a - a.min()) / max(a.max() - a.min(), 1e-9)
    return V[(t >= lo) & (t <= hi)].mean(0)

def cen(name): return BY[name]['V'].mean(0)

J = {}      # nom -> position monde (repos)
PAR = {}    # nom -> parent
def joint(n, p, parent): J[n] = np.array(p, float); PAR[n] = parent

SIDES = (('L', 'Left', 'left'), ('R', 'Right', 'right'))
hips = {}
for s, S_, s_ in SIDES:
    fem = BY[f'{S_} femur']['V']
    top = fem[fem[:, 1] > fem[:, 1].max() - 0.06]
    # la tete femorale est la partie la plus mediale du haut du femur
    med = top[np.abs(top[:, 0]) <= np.percentile(np.abs(top[:, 0]), 30)]
    hips[s] = med.mean(0)
root = (hips['L'] + hips['R']) / 2 + np.array([0, 0.03, 0])
joint('root', root, None)
joint('spine', cen('Third lumbar vertebra'), 'root')
joint('chest', cen('Tenth thoracic vertebra'), 'spine')
joint('neck', cen('Seventh cervical vertebra'), 'chest')
joint('head', cen('Atlas'), 'neck')
skull_top = max(BY[n]['V'][:, 1].max() for n in ('Frontal bone', 'Left parietal bone'))
TIP = {'head': np.array([0, skull_top, J['head'][2]])}
for s, S_, s_ in SIDES:
    cl = BY[f'{S_} clavicle']['V']
    joint('clav.' + s, cl[np.argsort(np.abs(cl[:, 0]))[:20]].mean(0), 'chest')
    joint('uarm.' + s, part(f'{S_} humerus', 0.93, 1.0), 'clav.' + s)
    joint('farm.' + s, part(f'{S_} humerus', 0.0, 0.05), 'uarm.' + s)
    wr = np.vstack([BY[f'{S_} radius']['V'], BY[f'{S_} ulna']['V']])
    joint('hand.' + s, wr[wr[:, 1] < wr[:, 1].min() + 0.012].mean(0), 'farm.' + s)
    TIP['hand.' + s] = BY[f'Distal phalanx of {s_} middle finger']['V'].mean(0)
    joint('thigh.' + s, hips[s], 'root')
    joint('shin.' + s, part(f'{S_} femur', 0.0, 0.04), 'thigh.' + s)
    joint('foot.' + s, part(f'{S_} tibia', 0.0, 0.03), 'shin.' + s)
    mt = np.vstack([BY[f'Proximal phalanx of {s_} {t}']['V'] for t in ('big toe', 'second toe', 'third toe', 'fourth toe', 'little toe')])
    ball = mt[mt[:, 2] < np.percentile(mt[:, 2], 35)].mean(0)
    joint('toe.' + s, ball, 'foot.' + s)
    TIP['toe.' + s] = BY[f'Distal phalanx of {s_} big toe']['V'].mean(0)
ORDER = list(J)
IDX = {n: i for i, n in enumerate(ORDER)}
for n in ORDER: print(f'  {n:8s}', np.round(J[n], 3))

# Segments de reference par articulation, pour mesurer la proximite d'un sommet.
SEG = {n: [] for n in ORDER}
def seg(n, a, b): SEG[n].append((np.array(a, float), np.array(b, float)))
seg('root', hips['L'], hips['R']); seg('root', J['root'], J['spine'])
seg('root', hips['L'] + [0.05, 0.10, 0], hips['R'] + [-0.05, 0.10, 0])        # cretes iliaques
seg('spine', J['spine'], J['chest'])
for dx in (-0.11, 0.11):                                                        # flancs
    seg('spine', J['spine'] + [dx, -0.02, 0.05], J['chest'] + [dx, -0.04, 0.06])
seg('chest', J['chest'], J['neck'])
st_top, st_bot = cen('Manubrium'), cen('Xiphoid process')
seg('chest', st_top, st_bot)                                                    # sternum
for dx in (-0.13, 0.13):                                                        # cage thoracique laterale
    seg('chest', [dx, st_top[1] - 0.03, J['chest'][2] + 0.07], [dx, st_bot[1] - 0.04, J['chest'][2] + 0.07])
seg('neck', J['neck'], J['head'])
seg('head', J['head'], TIP['head']); seg('head', J['head'] + [0, 0.07, 0.03], J['head'] + [0, 0.07, 0.11])
for s, S_, s_ in SIDES:
    seg('clav.' + s, J['clav.' + s], J['uarm.' + s])
    sc = BY[f'{S_} scapula']['V']
    seg('clav.' + s, sc[np.argmax(sc[:, 1])], sc[np.argmin(sc[:, 1])])            # omoplate
    seg('uarm.' + s, J['uarm.' + s], J['farm.' + s])
    seg('farm.' + s, J['farm.' + s], J['hand.' + s])
    seg('hand.' + s, J['hand.' + s], TIP['hand.' + s])
    seg('thigh.' + s, J['thigh.' + s], J['shin.' + s])
    seg('shin.' + s, J['shin.' + s], J['foot.' + s])
    heel = BY[f'{S_} calcaneus']['V']; heel = heel[np.argmin(heel[:, 2])]
    seg('foot.' + s, heel, J['toe.' + s]); seg('foot.' + s, J['foot.' + s], J['toe.' + s])
    seg('toe.' + s, J['toe.' + s], TIP['toe.' + s])

def dist_seg(P, a, b):
    ab = b - a; t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
def dist_joint(P, n): return np.min([dist_seg(P, a, b) for a, b in SEG[n]], axis=0)

# ------------------------------------------------- regles : os autorises et groupe
# (motif, articulations autorisees, groupe). 'S' designe le cote de la structure.
R = lambda *a: a
BONE_RULES = [
 R(r'femur', ['thigh.S']), R(r'patella|tibia|fibula', ['shin.S']),
 R(r'phalanx of (left|right) .*toe', ['toe.S']),
 R(r'calcaneus|talus|cuboid|cuneiform|navicular|metatarsal', ['foot.S']),
 R(r'humerus', ['uarm.S']), R(r'radius|ulna', ['farm.S']),
 R(r'finger|thumb|metacarpal|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetr', ['hand.S']),
 R(r'clavicle|scapula', ['clav.S']),
 R(r'hip bone|sacrum|coccyx', ['root']),
 R(r'lumbar', ['spine']),
 R(r'thoracic|rib|costal|sternum|manubrium|xiphoid', ['chest']),
 R(r'atlas|axis|cervical', ['neck']),
 R(r'.*', ['head']),
]
MUSCLE_RULES = [
 # pied / main en premier : leurs noms contiennent des mots ambigus (hallucis, digitorum...)
 R(r'of (left|right) foot|hallucis brevis|abductor hallucis|adductor hallucis|flexor digitorum brevis|extensor digitorum brevis', ['foot.S', 'toe.S'], 'feet'),
 R(r'of (left|right) hand|pollicis brevis|opponens|adductor pollicis|retinaculum', ['hand.S'], 'hands'),
 R(r'gastrocnemius|plantaris|popliteus', ['thigh.S', 'shin.S', 'foot.S'], 'calves'),
 R(r'soleus|calcaneal', ['shin.S', 'foot.S'], 'calves'),
 R(r'tibialis|fibularis|digitorum longus|hallucis longus', ['shin.S', 'foot.S'], 'shins'),
 R(r'rectus femoris', ['root', 'thigh.S', 'shin.S'], 'quads'),
 R(r'vastus', ['thigh.S', 'shin.S'], 'quads'),
 R(r'biceps femoris|semimembranosus|semitendinosus', ['root', 'thigh.S', 'shin.S'], 'hams'),
 R(r'adductor|pectineus|gracilis', ['root', 'thigh.S'], 'adductors'),
 R(r'sartorius', ['root', 'thigh.S', 'shin.S'], 'hipflex'),
 R(r'psoas|iliacus', ['spine', 'root', 'thigh.S'], 'hipflex'),
 R(r'glute|piriformis|gemellus|obturator|quadratus femoris|tensor fasciae', ['root', 'thigh.S'], 'glutes'),
 R(r'iliotibial', ['root', 'thigh.S', 'shin.S'], 'glutes'),
 R(r'deltoid', ['clav.S', 'uarm.S'], 'delts'),
 R(r'pectoralis major', ['chest', 'uarm.S'], 'chest'),
 R(r'pectoralis minor|subclavius', ['chest', 'clav.S'], 'chest'),
 R(r'latissimus', ['root', 'spine', 'chest', 'uarm.S'], 'lats'),
 R(r'teres major', ['clav.S', 'uarm.S'], 'lats'),
 R(r'teres minor|infraspinatus|supraspinatus|subscapularis', ['clav.S', 'uarm.S'], 'upperback'),
 R(r'rhomboid|levator scapulae', ['chest', 'neck', 'clav.S'], 'upperback'),
 R(r'trapezius', ['head', 'neck', 'chest', 'clav.S'], 'traps'),
 R(r'serratus anterior', ['chest', 'clav.S'], 'serratus'),
 R(r'biceps brachii|coracobrachialis', ['clav.S', 'uarm.S', 'farm.S'], 'biceps'),
 R(r'brachialis', ['uarm.S', 'farm.S'], 'biceps'),
 R(r'long head of (left|right) triceps', ['clav.S', 'uarm.S', 'farm.S'], 'triceps'),
 R(r'triceps|anconeus', ['uarm.S', 'farm.S'], 'triceps'),
 R(r'brachioradialis|pronator|carpi|palmaris|digitorum|digiti|indicis|pollicis|supinator', ['uarm.S', 'farm.S', 'hand.S'], 'forearms'),
 R(r'rectus abdominis|linea alba', ['root', 'spine', 'chest'], 'abs'),
 R(r'oblique|transversus abdominis', ['root', 'spine', 'chest'], 'obliques'),
 R(r'iliocostalis lumborum|longissimus thoracis|spinalis|multifidus (lumborum|thoracis)|rotatores|semispinalis thoracis|quadratus lumborum|thoracolumbar|serratus posterior|iliocostalis thoracis', ['root', 'spine', 'chest'], 'lowerback'),
 R(r'intercostal', ['chest'], 'other'),
 R(r'sternocleido|scalen|splenius|capitis|cervicis|hyoid|thyroid', ['chest', 'neck', 'head'], 'neck'),
 R(r'.*', ['head'], 'face'),
]

def rule_for(s):
    rules = BONE_RULES if s['layer'] == 'skeleton' else MUSCLE_RULES
    for r in rules:
        if re.search(r[0], s['low']):
            side = 'L' if s['side'] == 'left' else 'R' if s['side'] == 'right' else None
            if side is None and any('.S' in b for b in r[1]):
                m = re.search(r'\b(left|right)\b', s['low'])
                side = 'L' if (m and m.group(1) == 'left') else 'R' if m else None
            bones = []
            for b in r[1]:
                if '.S' in b:
                    bones += [b.replace('S', side)] if side else [b.replace('S', 'L'), b.replace('S', 'R')]
                else: bones.append(b)
            return bones, (r[2] if len(r) > 2 else 'skeleton')
    raise RuntimeError(s['name'])

# --------------------------------------------------------- allegement + poids
def simplify(V, F, keep):
    if len(F) < 260: return V, F
    v2, f2 = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - keep)
    return (v2.astype(np.float64), f2.astype(np.int64)) if len(f2) >= 40 else (V, F)

def normals(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(n, F[:, k], fn)
    l = np.linalg.norm(n, axis=1, keepdims=True); l[l == 0] = 1
    return n / l

def weights(V, F, bones, rigid):
    W = np.zeros((len(V), len(ORDER)))
    if rigid or len(bones) == 1:
        if len(bones) == 1: W[:, IDX[bones[0]]] = 1; return W
    D = np.stack([dist_joint(V, b) for b in bones], 1)
    w = 1.0 / (D ** 4 + 1e-8)
    if rigid:                                   # un os reste rigide : il suit l'articulation la plus proche
        k = np.argmax(w.sum(0)); W[:, IDX[bones[k]]] = 1; return W
    w /= w.sum(1, keepdims=True)
    # lissage le long de la surface du muscle, pour des transitions sans cassure
    nb = [[] for _ in range(len(V))]
    for a, b, c in F: nb[a] += [b, c]; nb[b] += [a, c]; nb[c] += [a, b]
    for _ in range(4):
        w2 = w.copy()
        for i, n_ in enumerate(nb):
            if n_: w2[i] = 0.5 * w[i] + 0.5 * w[n_].mean(0)
        w = w2
    w /= w.sum(1, keepdims=True)
    for k, b in enumerate(bones): W[:, IDX[b]] = w[:, k]
    return W

GROUPS = {}
tot_in = tot_out = 0
for s in ST:
    bones, grp = rule_for(s)
    keep = KEEP if s['layer'] != 'skeleton' else KEEP * 0.75
    if grp in ('face', 'hands', 'feet'): keep *= 0.7
    if s['layer'] == 'deep muscles': keep *= 0.6
    V, F = simplify(s['V'], s['F'], keep)
    tot_in += len(s['F']); tot_out += len(F)
    # la nuance de fibre d'origine est reportee par plus proche voisin
    lum = s['C'].mean(1)[cKDTree(s['V']).query(V)[1]] if len(V) != len(s['V']) else s['C'].mean(1)
    W = weights(V, F, bones, s['layer'] == 'skeleton')
    g = GROUPS.setdefault(grp, dict(V=[], F=[], N=[], W=[], L=[], n=0))
    g['F'].append(F + g['n']); g['V'].append(V); g['N'].append(normals(V, F)); g['W'].append(W); g['L'].append(lum)
    g['n'] += len(V)
print(f'triangles {tot_in} -> {tot_out}  ({100 * tot_out / tot_in:.0f} %)')

# ------------------------------------------------------------------ ecriture
buf = bytearray(); views = []; accs = []
def add(arr, target=None, **kw):
    global buf
    while len(buf) % 4: buf += b'\0'
    views.append(dict(buffer=0, byteOffset=len(buf), byteLength=arr.nbytes, **({'target': target} if target else {})))
    buf += arr.tobytes()
    ctype = {v: k for k, v in CT.items()}[arr.dtype.type]
    a = dict(bufferView=len(views) - 1, componentType=ctype, count=len(arr), type={1: 'SCALAR', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[arr.shape[1] if arr.ndim > 1 else 1], **kw)
    accs.append(a); return len(accs) - 1

nodes = []
for n in ORDER:
    p = J[n] - (J[PAR[n]] if PAR[n] else 0)
    nodes.append(dict(name=n, translation=[float(x) for x in p]))
for n in ORDER:
    if PAR[n]: nodes[IDX[PAR[n]]].setdefault('children', []).append(IDX[n])

# Les positions restent des entiers 16 bits (0,1 mm) : l'echelle est portee par
# les matrices inverses de liaison, puisqu'un maillage deforme ignore son noeud.
ibm = np.zeros((len(ORDER), 16), np.float32)
for i, n in enumerate(ORDER):
    M = np.eye(4); M[:3, 3] = -J[n]; M = M @ np.diag([SCALE, SCALE, SCALE, 1.0])
    ibm[i] = M.T.reshape(16)
skin = dict(joints=list(range(len(ORDER))), inverseBindMatrices=add(ibm), skeleton=0)

meshes = []; mesh_nodes = []
for grp in sorted(GROUPS):
    g = GROUPS[grp]
    V = np.vstack(g['V']); F = np.vstack(g['F']); N = np.vstack(g['N']); W = np.vstack(g['W']); L = np.concatenate(g['L'])
    P16 = np.round(V / SCALE).astype(np.int16)
    N8 = np.zeros((len(V), 4), np.int8); N8[:, :3] = np.round(N * 127)
    top = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, top, 1); w4 /= w4.sum(1, keepdims=True)
    q = np.floor(w4 * 255).astype(np.int32)
    q[np.arange(len(q)), 0] += 255 - q.sum(1)                # la somme fait exactement 255
    C8 = np.full((len(V), 4), 255, np.uint8); C8[:, :3] = np.clip((0.45 + 0.55 * L) * 255, 0, 255)[:, None]   # nuance de fibre adoucie
    P4 = np.zeros((len(V), 4), np.int16); P4[:, :3] = P16    # aligne sur 4 octets
    views_before = len(views)
    while len(buf) % 4: buf += b'\0'
    inter = np.zeros(len(V), dtype=[('p', '<i2', 4), ('n', 'i1', 4), ('j', 'u1', 4), ('w', 'u1', 4), ('c', 'u1', 4)])
    inter['p'] = P4; inter['n'] = N8; inter['j'] = top.astype(np.uint8); inter['w'] = q.astype(np.uint8); inter['c'] = C8
    views.append(dict(buffer=0, byteOffset=len(buf), byteLength=inter.nbytes, byteStride=inter.dtype.itemsize, target=34962))
    buf += inter.tobytes(); bv = len(views) - 1
    def A(off, ct, ty, **kw):
        accs.append(dict(bufferView=bv, byteOffset=off, componentType=ct, count=len(V), type=ty, **kw)); return len(accs) - 1
    att = dict(POSITION=A(0, 5122, 'VEC3', min=[int(x) for x in P16.min(0)], max=[int(x) for x in P16.max(0)]),
               NORMAL=A(8, 5120, 'VEC3', normalized=True), JOINTS_0=A(12, 5121, 'VEC4'),
               WEIGHTS_0=A(16, 5121, 'VEC4', normalized=True), COLOR_0=A(20, 5121, 'VEC4', normalized=True))
    ind = F.astype(np.uint16 if len(V) < 65536 else np.uint32).reshape(-1)
    meshes.append(dict(name=grp, primitives=[dict(attributes=att, indices=add(ind, 34963), material=0 if grp == 'skeleton' else 1)]))
    nodes.append(dict(name='m_' + grp, mesh=len(meshes) - 1, skin=0, extras=dict(group=grp)))
    mesh_nodes.append(len(nodes) - 1)
    print(f'  {grp:10s} sommets {len(V):6d}  triangles {len(F):6d}')

rest = {n: [round(float(x), 5) for x in J[n]] for n in ORDER}
# Reperes anatomiques pour l'animation : le coude se plie vers l'olecrane (arriere),
# le genou vers la rotule (avant) ; la paume est du cote des muscles du pouce.
def unit(v): return v / max(np.linalg.norm(v), 1e-9)
def perp(v, d): d = unit(d); return unit(v - (v @ d) * d)
bend = {}; palm = {}
for s, S_, s_ in SIDES:
    ul = BY[f'{S_} ulna']['V']; ole = ul[ul[:, 1] > ul[:, 1].max() - 0.015].mean(0)
    bend['arm.' + s] = perp(ole - J['farm.' + s], J['farm.' + s] - J['uarm.' + s])
    bend['leg.' + s] = perp(cen(f'{S_} patella') - J['shin.' + s], J['shin.' + s] - J['thigh.' + s])
    meta = np.vstack([BY[f'{S_} {k} metacarpal bone']['V'] for k in ('second', 'third', 'fourth', 'fifth')]).mean(0)
    lum = BY[f'Set of lumbricals of {s_} hand']['V'].mean(0)
    across = cen(f'{S_} fifth metacarpal bone') - cen(f'{S_} second metacarpal bone')
    pn = unit(np.cross(unit(TIP['hand.' + s] - J['hand.' + s]), across))
    palm[s] = pn if pn @ (lum - meta) > 0 else -pn
    print('  repere', s, 'coude', np.round(bend['arm.' + s], 2), 'genou', np.round(bend['leg.' + s], 2), 'paume', np.round(palm[s], 2))
bend = {k: [round(float(x), 4) for x in v] for k, v in bend.items()}
palm = {k: [round(float(x), 4) for x in v] for k, v in palm.items()}
tips = {n: [round(float(x), 5) for x in TIP[n]] for n in TIP}
gltf = dict(asset=dict(version='2.0', generator='forge build_body.py',
                       copyright='Anatomie : Ecorche (Charleeh), BodyParts3D, Z-Anatomy - CC BY-SA 4.0'),
            extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
            scene=0, scenes=[dict(nodes=[0] + mesh_nodes, extras=dict(rest=rest, tips=tips, bend=bend, palm=palm))],
            nodes=nodes, meshes=meshes, skins=[skin],
            materials=[dict(name='Bone', pbrMetallicRoughness=dict(baseColorFactor=[0.92, 0.89, 0.82, 1], metallicFactor=0, roughnessFactor=0.7)),
                       dict(name='Muscle', pbrMetallicRoughness=dict(baseColorFactor=[0.75, 0.72, 0.69, 1], metallicFactor=0, roughnessFactor=0.6))],
            accessors=accs, bufferViews=views, buffers=[dict(byteLength=len(buf))])
js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
while len(buf) % 4: buf += b'\0'
with open(OUT, 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(buf)))
    f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
    f.write(struct.pack('<I4s', len(buf), b'BIN\0')); f.write(bytes(buf))
print('ecrit', OUT, f'{(12 + 16 + len(js) + len(buf)) / 1e6:.2f} Mo')
