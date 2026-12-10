# Sport + (nom affiché : FORGE)

App d'entraînement sur une seule page HTML, sans framework, pensée pour le téléphone. Textes en français.

## Règles de travail
- Petites modifications, une chose à la fois. Réponses courtes.
- Pas de documentation, de README ni de commentaires longs sans demande.
- Ajouter ou changer un mouvement = toucher un fichier `exercises/<id>.json`, jamais `src/body3d.js`.
- Ne pas éditer `dist/` (généré). Après chaque changement : `node build.js`.
- Vérifier dans le navigateur avant de dire que ça marche.

## Démarrer
```bash
node build.js
python -m http.server 8000 --directory dist
```
Puis ouvrir `http://localhost:8000/forge.html` (en `file://`, la 3D ne se charge pas).

## Structure
```
exercises/<id>.json   un exercice par fichier (textes, visuels, bloc "move3d" facultatif)
exercises/_ordre.json ordre d'affichage ; un fichier absent de la liste va à la fin
src/body3d.js         moteur 3D générique (three.js r147) : ne connaît aucun exercice
src/shell_head.html   CSS      src/shell_body.html   HTML
src/shell_js.html     moteur de l'app (programmes, séance, suivi, stats)
src/ui.html           thème clair/sombre, séance du jour, accueil des nouveaux, accessibilité
src/coach.js          coach adaptatif (plan perso, blocs de 4 sem., ajustement au ressenti) ; inséré par build.js avant l'INIT du moteur
src/progress.js       stats de progression : bilan, courbes par exercice, records, mensurations (`S.body`)
assets/               photos (img/), animations 2D (gv/), mannequin (body.wasm = glTF), three/
src/pwa.js            installation guidée, rappels (`S.rem` : agenda .ics, notifications), hors ligne complet ; inséré après coach.js
src/sw.js             service worker (page réseau d'abord, 3 s max, puis cache ; visuels en cache ; rappels) ; assets/pwa/ : icônes, captures
                      sur le site, la 3D (head3d + body3d) est un fichier à part `b3d.<hash>.js`, chargé à la première vue 3D
build.js              assemble tout dans dist/ et lance tools/verify.js
vercel.json           déploiement Vercel : `node build.js`, dossier `dist/`, page d'accueil `index.html`
```
`FORGE_NO_GV=1 node build.js` : build sans les animations Gym visual (licence : usage personnel).

## Un exercice (JSON)
`id` (= nom du fichier), `name`, `cat` (push·pull·legs·core·cardio·mob), `modes` (`hsg` partout,
`sg` street+salle, `g` salle), `muscles`, `type` (reps|time), `val` [débutant, inter, confirmé],
`tip`, `img`, `gv`, `steps`, `src`. Facultatifs : `err` (2 erreurs à éviter), `facile` / `dur` (id de la
variante plus simple / plus difficile : `facile` ne doit jamais avoir un `niv` plus élevé), `kg` (charge de départ : active le suivi du poids),
`niv` (difficulté 1 à 5, obligatoire), `tags` (`saut`, `poignets`, `genoux` : servent aux réglages « Sans sauts », « Ménager… »),
`tempo` (consigne de rythme), `sci` (ce que dit la recherche) + `ref` (clés de `REFS` dans `src/shell_js.html`).
Les échauffements ont un id en `mob_`, les étirements en `etir_`.

## Bloc `move3d` (mouvement 3D)
Modèles : `pompes.json`, `squats.json`, `tractions.json`. Une valeur est fixe (`[x,y,z]`) ou
animée (`[[début],[fin]]`). Les x sont donnés pour le côté gauche, le droit est en miroir.

- `prim`, `sec` : groupes musculaires colorés. `cam`, `look` : direction de vue. `dur` : secondes. `bar` : hauteur de barre. `floor` : décalage du sol.
- `root.mode` : `offset` (bassin déplacé de `move`), `pivot` (corps gainé sur les pieds,
  épaules à `height`), `hang` (suspendu à la barre, `grip`, `top`, `z`).
- `rot` : rotations en degrés par os (`root spine chest neck head clav uarm farm hand thigh shin foot toe`).
- `ik` : appuis mains/pieds. `limb` arm|leg, `from` rest|joint|start|bar|world, `to`, `pole`. `flat` : os remis à plat (pieds). `hand` : `fingers`, `palm`.
- `props` : supports posés au sol (table, chaise) : `size` [l,h,p], `from` start|world, `at` [x,z]. `root.lift` : hauteur des pieds.
Un mouvement d'une nouvelle famille peut demander un nouveau `root.mode` dans le moteur.

## Bloc `fig` (pictogramme 2D, si pas de photo libre)
`src/fig2d.js` dessine 2 images SVG (départ, fin) de profil, ou de face avec `view:"front"`. Par image : `hip` [x,y] (m, sol à 0),
`torso` (degrés : 0 devant, 90 haut), `arm`/`leg` [proche, lointain] = angles `[a1,a2(,pied)]` ou cible `{t:[x,y],b:±1,f}`.
`props` : `wall`, `box` [x0,x1,h], `bar`/`pbar` [x,y], `hbar` [x0,x1,y]. `hold` : `kb`, `belt`. Contrôle : `node tools/fig_sheet.js id > f.html`.

## Pièges
- `localStorage['forge.v1']` garde l'historique : ne pas renommer les `id` d'exercices. `S.v5` marque le passage à 5 niveaux (`clean`).
- `alert`/`confirm` ne marchent pas en artifact : confirmations par second clic (`armConfirm`).
- Artifact claude.ai : pas de fichier externe, pas d'extension `.glb` (d'où `body.wasm`).
- `tools/build_db.py` et `enrich.py` produisaient l'ancien `exercises_fr.js` : ne plus les utiliser.

## Licences
Animations `gv/` : © Gym visual, usage personnel seulement. Mannequin 3D : CC BY-SA 4.0. Tête : MakeHuman, CC0 (`src/head3d.js`, généré par `tools/build_head.js`).

## Où on en est (09/12/2026)
- 268 exercices, 27 programmes, 12 plans. Aperçu avant séance, favoris, export/import, calendrier, PWA hors ligne.
- Format « Séries », échauffement et étirements au choix à chaque séance, ressenti d'effort, fiche « La méthode » (`SCIENCE`, sources vérifiées : ne pas en inventer).
- 5 niveaux (`LEVELS` : Reprise → Expert). `adaptList` remplace les exercices trop durs, trop faciles ou à éviter en suivant `facile` / `dur`. Programme avec `keep:true` : jamais adapté au niveau. Test de niveau (`LVQ`) : simple repère, pas une mesure.
- 9 exercices en 3D sur 268 : pompes (classiques, larges, serrées, diamant, prise inversée, inclinées, déclinées), squats, tractions.
- Coach adaptatif (`S.coach`) : objectif, jours, durée, terrain ; blocs 3+1 allégée, semaine refaite si < moitié des séances, effort de séance 0-10 (`hist[].rpe`) qui règle le volume.
- Rendu illustration fait (contour, ombre, short). Tête et cheveux codés à la main : jugés pas beaux, à refaire.
- Piste retenue, pas commencée : personnage généré par IA 3D (connecteur Magnific, ou Meshy/Rodin + Blender MCP) ; annoncer le coût avant.
