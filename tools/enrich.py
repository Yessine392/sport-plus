# Ajoute a chaque exercice l'animation Gym Visual (gv) et les etapes en francais (steps).
import json,sys,os,io,subprocess
from PIL import Image
S=sys.argv[1]
d=json.load(open(S+'/gvdata/exercises.json',encoding='utf-8'))
byname={x['name'].lower():x for x in d}; byid={x['id']:x for x in d}
m=json.load(open(S+'/gvdata/map_ok.json'))
for k in ['bench_sprint','box_jump_avant','sprawls','squat_thrusts','mob_dos']: m.pop(k,None)
EXTRA={'pompes_prise_inversee':'incline reverse grip push-up','tractions_neutres':'pull up (neutral grip)','squats':'potty squat',
'pont_fessier':'low glute bridge on floor','pont_fessier_uni':'single leg bridge with outstretched leg','nordic_curl':'glute-ham raise',
'elevations_laterales_jambe':'side hip abduction','pistol_assiste':'single leg squat (pistol) male','squat_bulgare':'dumbbell single leg split squat',
'step_up':'dumbbell step-up','mollets_elastique':'band two legs calf raise - (band under both legs) v. 2','planche_laterale':'side bridge v. 2',
'sit_ups':'sit-up v. 2','releves_jambes':'lying leg raise flat bench','crunch_inverse_decline':'reverse crunch','high_knees':'half knee bends (male)',
'developpe_militaire':'barbell standing wide military press','band_pull_apart':'band reverse fly','mob_dos':'spine stretch'}
for k,n in EXTRA.items(): m[k]=byname[n]['id']
js=io.open(S+'/exercises_fr.js',encoding='utf-8').read()
ex=json.loads(js[js.index('['):js.rindex(']')+1])
os.makedirs(S+'/gv_gif',exist_ok=True); os.makedirs(S+'/gvout/gv',exist_ok=True)
tot=0; n=0
for e in ex:
    e.pop('gv',None); e.pop('steps',None)
    gid=m.get(e['id'])
    if not gid: continue
    x=byid[gid]; g=S+'/gv_gif/'+gid+'.gif'
    if not os.path.exists(g) or os.path.getsize(g)<1000:
        subprocess.run(['curl','-sS','--retry','2','--max-time','40','-o',g,'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/'+x['gif_url']],check=True)
    im=Image.open(g); frames=[]; durs=[]
    for i in range(im.n_frames):
        im.seek(i); frames.append(im.convert('RGB')); durs.append(im.info.get('duration',80))
    out=S+'/gvout/gv/'+gid+'.webp'
    frames[0].save(out,'WEBP',save_all=True,append_images=frames[1:],duration=durs,loop=0,quality=82,method=4)
    tot+=os.path.getsize(out); n+=1
    e['gv']='gv/'+gid+'.webp'
    st=(x.get('instruction_steps') or {}).get('fr') or []
    e['steps']=[s for s in st if not s.lower().startswith('répète')][:6]
io.open(S+'/exercises_fr.js','w',encoding='utf-8').write('const EXERCISES = '+json.dumps(ex,ensure_ascii=False,separators=(',',':'))+';\n')
print('animes:',n,'/',len(ex),'| poids webp: %.1f Mo'%(tot/1e6))
print('sans animation:',[e['id'] for e in ex if 'gv' not in e])
print('ni photo ni animation:',[e['id'] for e in ex if 'gv' not in e and not e['img']])
