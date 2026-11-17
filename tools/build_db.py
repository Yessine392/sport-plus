# -*- coding: utf-8 -*-
"""Construit la base d'exercices FR de l'app a partir de free-exercise-db (Unlicense).
Valide chaque slug contre le dataset pour eviter les images 404.
Sortie : exercises_fr.js
"""
import json, sys, os

SRC = sys.argv[1]
OUT = sys.argv[2]
raw = json.load(open(SRC, encoding='utf-8'))
INDEX = {d['id']: d for d in raw}

# (slug|None, id_app, nom FR, cat, modes, muscles FR, type, [deb,int,avc], conseil)
# cat: push | pull | legs | core | cardio | mob
# modes: h=maison sans materiel, s=street workout, g=avec materiel
E = [
# ---------------- PUSH ----------------
("Pushups","pompes","Pompes","push","hs","Pectoraux · Triceps","reps",[8,15,25],"Coudes à 45°, corps gainé d'un bloc."),
("Incline_Push-Up","pompes_inclinees","Pompes inclinées","push","hs","Pectoraux","reps",[10,18,28],"Mains sur une table : plus le support est haut, plus c'est accessible."),
("Push-Ups_With_Feet_Elevated","pompes_declinees","Pompes déclinées","push","hs","Haut des pecs · Épaules","reps",[5,10,16],"Pieds sur une chaise, regard légèrement devant les mains."),
("Push-Ups_-_Close_Triceps_Position","pompes_serrees","Pompes serrées","push","hs","Triceps","reps",[5,10,18],"Coudes qui frôlent les côtes, jamais vers l'extérieur."),
("Push-Up_Wide","pompes_larges","Pompes larges","push","hs","Pectoraux","reps",[6,12,20],"Descends la poitrine entre les mains, pas devant."),
("Close-Grip_Push-Up_off_of_a_Dumbbell","pompes_diamant","Pompes diamant","push","hs","Triceps · Pectoraux","reps",[4,9,16],"Mains en losange sous le sternum, descente lente."),
("Clock_Push-Up","pompes_horloge","Pompes horloge","push","h","Pectoraux · Gainage","reps",[4,8,12],"Déplace les pieds autour des mains comme les aiguilles d'une horloge."),
("Single-Arm_Push-Up","pompes_un_bras","Pompes un bras","push","hs","Pectoraux · Gainage","reps",[2,5,10],"Pieds très écartés pour l'équilibre, bassin fixe."),
("Plyo_Push-up","pompes_claquees","Pompes claquées","push","hs","Explosivité","reps",[4,8,14],"Amortis en fléchissant les coudes à la réception."),
("Handstand_Push-Ups","atr_pompes","Pompes ATR","push","hs","Épaules","reps",[2,5,10],"Contre un mur. Descends seulement ce que tu peux remonter."),
("Bench_Dips","dips_banc","Dips sur banc","push","hs","Triceps","reps",[8,14,22],"Dos près de la chaise, épaules basses et loin des oreilles."),
("Push_Up_to_Side_Plank","pompe_planche_lat","Pompe + planche latérale","push","h","Pectoraux · Obliques","reps",[6,10,16],"Ouvre tout le buste vers le plafond en haut du mouvement."),
("Incline_Push-Up_Reverse_Grip","pompes_prise_inversee","Pompes prise inversée","push","h","Pectoraux bas · Biceps","reps",[6,10,16],"Doigts vers toi : va doucement, les poignets doivent s'habituer."),
("Parallel_Bar_Dip","dips_barres","Dips aux barres","push","sg","Triceps · Pectoraux","reps",[4,10,18],"Buste droit pour les triceps, penché en avant pour les pectoraux."),
("Dips_-_Chest_Version","dips_pectoraux","Dips version pectoraux","push","sg","Pectoraux","reps",[4,9,16],"Penche le buste à 30° et écarte légèrement les coudes."),
("Ring_Dips","dips_anneaux","Dips aux anneaux","push","sg","Triceps · Stabilisateurs","reps",[3,6,12],"Verrouille les anneaux contre les hanches en haut."),
("Suspended_Push-Up","pompes_suspendues","Pompes en suspension","push","sg","Pectoraux · Gainage","reps",[5,10,18],"Anneaux ou TRX : plus instable, donc plus de gainage."),

# ---------------- PULL / DOS ----------------
("Pullups","tractions","Tractions","pull","sg","Dorsaux · Biceps","reps",[3,8,15],"Démarre en tirant les omoplates vers le bas, pas avec les bras."),
("Chin-Up","tractions_supination","Tractions supination","pull","sg","Biceps · Dorsaux","reps",[3,9,16],"Paumes vers toi : plus de biceps, souvent plus facile."),
("Wide-Grip_Rear_Pull-Up","tractions_larges","Tractions prise large","pull","sg","Grand dorsal","reps",[2,6,12],"Prise large : l'amplitude diminue, la tension sur le dos augmente."),
("V-Bar_Pullup","tractions_neutres","Tractions prise neutre","pull","sg","Dorsaux · Avant-bras","reps",[3,8,14],"La prise la plus douce pour les épaules."),
("Scapular_Pull-Up","tractions_scapulaires","Tractions scapulaires","pull","sg","Trapèzes · Omoplates","reps",[6,10,15],"Bras tendus : seules les omoplates bougent. Base de toute traction."),
("Band_Assisted_Pull-Up","tractions_elastique","Tractions à l'élastique","pull","sg","Dorsaux","reps",[5,10,15],"L'élastique aide en bas, là où c'est le plus dur."),
("Inverted_Row","rowing_inverse","Rowing inversé","pull","hsg","Dos · Biceps","reps",[6,12,20],"Sous une table ou une barre basse. Corps gainé en planche."),
("Muscle_Up","muscle_up","Muscle-up","pull","s","Dos · Pectoraux · Triceps","reps",[1,3,6],"Traction explosive jusqu'au sternum, puis bascule des poignets."),
("Rocky_Pull-Ups_Pulldowns","tractions_rocky","Tractions Rocky","pull","s","Dorsaux","reps",[2,4,8],"Alterne nuque et poitrine à chaque répétition."),
("One_Arm_Chin-Up","traction_un_bras","Traction un bras","pull","s","Dorsaux · Biceps","reps",[1,2,4],"Le graal du street workout. Travaille d'abord les négatives."),
("Superman","superman","Superman","pull","h","Lombaires · Dos","reps",[10,15,25],"Pause d'une seconde en haut, regard vers le sol."),
("Hyperextensions_With_No_Hyperextension_Bench","extensions_lombaires","Extensions lombaires","pull","h","Lombaires","reps",[10,16,24],"Au sol ou sur un lit, remonte sans à-coups."),

# ---------------- JAMBES ----------------
("Bodyweight_Squat","squats","Squats","legs","hs","Quadriceps · Fessiers","reps",[12,20,30],"Genoux dans l'axe des orteils, poids réparti sur tout le pied."),
("Freehand_Jump_Squat","jump_squats","Jump squats","legs","hs","Quadriceps · Explosivité","reps",[8,14,20],"Réception souple, enchaîne directement dans le squat suivant."),
("Bodyweight_Walking_Lunge","fentes_marchees","Fentes marchées","legs","hs","Quadriceps · Fessiers","reps",[10,16,24],"Grand pas : le genou avant reste au-dessus de la cheville."),
("Crossover_Reverse_Lunge","fentes_croisees","Fentes arrière croisées","legs","h","Fessiers · Stabilité","reps",[8,14,20],"Le pied arrière croise derrière : excellent pour le moyen fessier."),
("Butt_Lift_Bridge","pont_fessier","Pont fessier","legs","h","Fessiers · Ischios","reps",[15,22,30],"Pause d'une seconde en haut, serre fort les fessiers."),
("Single_Leg_Glute_Bridge","pont_fessier_uni","Pont fessier 1 jambe","legs","h","Fessiers · Unilatéral","reps",[8,12,18],"Bassin parfaitement horizontal, ne penche pas d'un côté."),
("Glute_Kickback","kickback_fessier","Kickback fessier","legs","h","Fessiers","reps",[12,18,26],"Ne cambre pas le bas du dos : le ventre reste serré."),
("Natural_Glute_Ham_Raise","nordic_curl","Nordic curl","legs","hs","Ischios","reps",[3,6,10],"Pieds bloqués, descends le plus lentement possible."),
("Side_Leg_Raises","elevations_laterales_jambe","Élévations latérales de jambe","legs","h","Abducteurs","reps",[12,18,26],"Pointe de pied vers l'avant pour cibler le moyen fessier."),
("Smith_Machine_Pistol_Squat","pistol_assiste","Pistol assisté","legs","hs","Quadriceps · Équilibre","reps",[3,6,10],"Tiens-toi à une porte. Descends en 3 secondes."),
("Split_Squat_with_Dumbbells","squat_bulgare","Squat bulgare","legs","hg","Quadriceps · Fessiers","reps",[6,12,18],"Pied arrière sur une chaise. Le roi du bas du corps à la maison."),
("Dumbbell_Step_Ups","step_up","Step-up","legs","hg","Quadriceps · Fessiers","reps",[10,16,24],"Pousse uniquement sur la jambe du haut, ne prends pas d'élan."),
("Box_Jump_Multiple_Response","box_jumps","Box jumps","legs","sg","Explosivité","reps",[6,12,18],"Monte haut, redescends en marchant pour épargner les genoux."),
("Lateral_Box_Jump","box_jumps_lateraux","Box jumps latéraux","legs","sg","Explosivité latérale","reps",[6,10,16],"Travaille la puissance de côté, souvent négligée."),
("Front_Box_Jump","box_jump_avant","Box jump avant","legs","sg","Quadriceps · Fessiers","reps",[6,10,16],"Atterris en squat, jamais jambes tendues."),
("Dumbbell_Seated_One-Leg_Calf_Raise","mollets_assis","Mollets assis","legs","g","Mollets","reps",[15,22,30],"Amplitude maximale : descends bas, monte haut."),
("Calf_Raises_-_With_Bands","mollets_elastique","Mollets à l'élastique","legs","g","Mollets","reps",[18,26,40],"Tempo lent, 2 secondes à la descente."),
("Bench_Sprint","bench_sprint","Bench sprint","legs","s","Cardio · Quadriceps","time",[20,30,45],"Alterne les pieds sur un banc, le plus vite possible."),

# ---------------- CORE ----------------
("Plank","planche","Planche","core","hs","Gainage complet","time",[25,45,80],"Serre ventre et fessiers : le bassin ne monte ni ne tombe."),
("Side_Bridge","planche_laterale","Planche latérale","core","hs","Obliques","time",[20,35,55],"Pousse le bassin vers le plafond. Change de côté à mi-temps."),
("Crunches","crunchs","Crunchs","core","h","Abdominaux","reps",[15,25,40],"Ne tire pas sur la nuque, le menton reste décollé du torse."),
("Sit-Up","sit_ups","Sit-ups","core","h","Abdominaux complets","reps",[10,18,30],"Remonte jusqu'à la verticale, redescends en contrôle."),
("Cross-Body_Crunch","crunch_croise","Crunch croisé","core","h","Obliques","reps",[14,22,34],"Coude vers le genou opposé, en tournant les épaules."),
("Reverse_Crunch","crunch_inverse","Crunch inversé","core","h","Bas des abdos","reps",[10,16,25],"Enroule le bassin vers le haut, ce ne sont pas les jambes qui tirent."),
("Flat_Bench_Lying_Leg_Raise","releves_jambes","Relevés de jambes","core","h","Bas des abdos","reps",[8,14,22],"Plaque le bas du dos au sol tout du long."),
("Russian_Twist","russian_twists","Russian twists","core","h","Obliques","reps",[16,26,40],"Tourne les épaules, pas seulement les bras."),
("Dead_Bug","dead_bug","Dead bug","core","h","Gainage · Coordination","reps",[10,16,24],"Expire en tendant, le dos reste collé au sol."),
("Flutter_Kicks","flutter_kicks","Flutter kicks","core","h","Bas des abdos","time",[20,30,45],"Mains sous les fesses si le bas du dos décolle."),
("Jackknife_Sit-Up","v_ups","V-ups","core","h","Abdominaux complets","reps",[6,12,20],"Monte buste et jambes ensemble pour former un V net."),
("Oblique_Crunches","crunch_obliques","Crunch obliques","core","h","Obliques","reps",[12,20,30],"Jambes basculées sur le côté, épaules décollées."),
("Hanging_Leg_Raise","releves_suspendus","Relevés de jambes suspendus","core","sg","Abdominaux · Grip","reps",[5,10,16],"Ne balance pas : contrôle la descente autant que la montée."),
("Hanging_Pike","hanging_pike","Hanging pike","core","s","Abdominaux","reps",[3,7,12],"Jambes tendues jusqu'à la barre. Objectif toe-to-bar."),
("Gorilla_Chin_Crunch","gorilla_chin","Gorilla chin crunch","core","s","Abdos · Dorsaux","reps",[4,8,14],"Traction et relevé de genoux en même temps."),
("Frog_Sit-Ups","frog_sit_ups","Frog sit-ups","core","h","Abdominaux","reps",[10,18,28],"Plantes de pieds jointes, genoux ouverts."),
("Decline_Reverse_Crunch","crunch_inverse_decline","Crunch inversé décliné","core","hg","Bas des abdos","reps",[8,14,22],"Tête plus haute que les hanches pour augmenter la difficulté."),

# ---------------- CARDIO (sans photo dans le dataset pour certains) ----------------
("Mountain_Climbers","mountain_climbers","Mountain climbers","cardio","hs","Cardio · Gainage","time",[20,30,45],"Épaules au-dessus des mains, bassin bas et stable."),
("Rope_Jumping","corde_a_sauter","Corde à sauter","cardio","hsg","Cardio · Mollets","time",[30,50,80],"Sauts minuscules, les talons ne touchent jamais le sol."),
(None,"burpees","Burpees","cardio","hs","Full body · Cardio","reps",[6,10,18],"La régularité bat la vitesse : trouve un rythme tenable."),
(None,"sprawls","Sprawls","cardio","hs","Full body","reps",[8,12,18],"Burpee sans pompe ni saut : le cardio sans l'usure."),
(None,"jumping_jacks","Jumping jacks","cardio","hs","Cardio complet","time",[25,40,60],"Reste léger sur l'avant des pieds."),
(None,"high_knees","Montées de genoux","cardio","hs","Cardio · Hanches","time",[20,30,45],"Genoux à hauteur de hanches, bras actifs comme en sprint."),
(None,"talons_fesses","Talons-fesses","cardio","hs","Cardio · Ischios","time",[20,30,45],"Buste droit, rythme soutenu et régulier."),
(None,"skater_jumps","Skater jumps","cardio","hs","Jambes · Latéral","reps",[10,16,24],"Saute large d'un pied à l'autre comme un patineur."),
(None,"plank_jacks","Plank jacks","cardio","hs","Cardio · Gainage","time",[20,30,45],"Le buste reste parfaitement immobile."),
(None,"bear_crawl","Bear crawl","cardio","hs","Full body · Coordination","time",[20,30,45],"Genoux à cinq centimètres du sol, dos plat."),
(None,"shadow_boxing","Shadow boxing","cardio","h","Cardio · Épaules","time",[30,50,80],"Mains hautes, la puissance vient de la rotation des hanches."),
(None,"squat_thrusts","Squat thrusts","cardio","hs","Full body","time",[20,30,45],"Reste bas : ne te redresses pas entre les répétitions."),
(None,"tuck_jumps","Tuck jumps","cardio","hs","Explosivité","reps",[6,12,18],"Ce sont les genoux qui montent, pas les mains qui descendent."),
(None,"pas_chasses","Pas chassés","cardio","hs","Cardio · Latéral","time",[20,30,45],"Reste en position basse, comme un défenseur de basket."),
(None,"wall_sit","Chaise murale","legs","hs","Quadriceps · Isométrie","time",[30,50,80],"Cuisses parallèles au sol, et surtout pas les mains dessus."),
(None,"hollow_hold","Hollow hold","core","hs","Gainage profond","time",[15,28,45],"Le gainage des gymnastes : bas du dos plaqué, position banane."),
(None,"squat_pulse","Squat pulsé","legs","hs","Quadriceps · Endurance","time",[25,40,60],"Reste en bas et pulse de quelques centimètres seulement."),
(None,"shoulder_taps","Shoulder taps","core","hs","Gainage anti-rotation","reps",[12,20,30],"Le bassin ne doit pas bouger d'un millimètre."),

# ---------------- MATERIEL : HALTERES ----------------
("Dumbbell_Bench_Press","dc_halteres","Développé couché haltères","push","g","Pectoraux","reps",[8,12,15],"Omoplates serrées, descends jusqu'à l'étirement sans forcer."),
("Incline_Dumbbell_Bench_With_Palms_Facing_In","dc_incline_halteres","Développé incliné haltères","push","g","Haut des pectoraux","reps",[8,12,15],"Banc à 30° : au-delà, ce sont les épaules qui travaillent."),
("Dumbbell_Flyes","ecartes_halteres","Écartés haltères","push","g","Pectoraux","reps",[10,14,18],"Coudes légèrement fléchis et figés : c'est un arc de cercle."),
("Dumbbell_Shoulder_Press","developpe_epaules","Développé épaules","push","g","Épaules","reps",[8,12,15],"Ne cambre pas : les côtes restent basses, le ventre serré."),
("Side_Lateral_Raise","elevations_laterales","Élévations latérales","push","g","Deltoïdes latéraux","reps",[10,15,20],"Monte jusqu'à l'horizontale, pas plus haut. Mène par le coude."),
("Bent_Over_Two-Dumbbell_Row","rowing_halteres","Rowing haltères","pull","g","Dos · Biceps","reps",[8,12,16],"Dos plat, tire les coudes vers les hanches."),
("Dumbbell_Shrug","shrugs","Shrugs","pull","g","Trapèzes","reps",[12,16,22],"Monte les épaules vers les oreilles, sans rouler."),
("Incline_Dumbbell_Curl","curl_incline","Curl incliné","pull","g","Biceps","reps",[8,12,16],"Bras derrière le buste : l'étirement maximal du biceps."),
("Dumbbell_One-Arm_Triceps_Extension","extension_triceps","Extension triceps nuque","push","g","Triceps","reps",[10,14,18],"Le coude reste haut et immobile près de l'oreille."),
("Dumbbell_Squat","squat_halteres","Squat haltères","legs","g","Quadriceps · Fessiers","reps",[10,15,20],"Haltères le long du corps, buste droit."),
("Dumbbell_Lunges","fentes_halteres","Fentes haltères","legs","g","Quadriceps · Fessiers","reps",[8,12,18],"Grand pas, descends à la verticale et non vers l'avant."),
("Goblet_Squat","goblet_squat","Goblet squat","legs","g","Quadriceps · Fessiers","reps",[10,15,20],"Poids contre la poitrine : le buste reste naturellement droit."),
("Romanian_Deadlift","souleve_terre_roumain","Soulevé de terre roumain","legs","g","Ischios · Fessiers","reps",[8,12,15],"Le mouvement vient des hanches, pas du dos. Jambes semi-tendues."),

# ---------------- MATERIEL : KETTLEBELL ----------------
("One-Arm_Kettlebell_Swings","kb_swing","Kettlebell swing","legs","g","Chaîne postérieure · Cardio","reps",[12,20,30],"C'est une poussée de hanches, pas un soulevé de bras."),
("Kettlebell_Thruster","kb_thruster","Kettlebell thruster","push","g","Full body","reps",[8,12,18],"Squat et développé en un seul mouvement fluide."),
("Alternating_Renegade_Row","renegade_row","Renegade row","pull","g","Dos · Gainage","reps",[6,12,18],"Pieds très écartés pour empêcher le bassin de tourner."),
("Kettlebell_Turkish_Get-Up_Squat_style","turkish_get_up","Turkish get-up","core","g","Full body · Stabilité","reps",[2,4,6],"Lent et méthodique. Le regard ne quitte jamais la kettlebell."),
("Front_Squats_With_Two_Kettlebells","front_squat_kb","Front squat kettlebells","legs","g","Quadriceps","reps",[8,12,16],"Coudes hauts, poids en position rack sur les épaules."),

# ---------------- MATERIEL : BARRE ----------------
("Barbell_Squat","squat_barre","Squat barre","legs","g","Quadriceps · Fessiers","reps",[6,10,15],"Brace le tronc avant de descendre, genoux vers l'extérieur."),
("Barbell_Bench_Press_-_Medium_Grip","developpe_couche","Développé couché","push","g","Pectoraux · Triceps","reps",[6,10,12],"Omoplates rétractées, pieds ancrés au sol, barre au bas des pecs."),
("Barbell_Deadlift","souleve_de_terre","Soulevé de terre","pull","g","Chaîne postérieure","reps",[5,8,12],"Barre au-dessus du milieu du pied, dos neutre, pousse le sol."),
("Bent_Over_Barbell_Row","rowing_barre","Rowing barre","pull","g","Dos","reps",[8,12,15],"Buste à 45°, tire vers le nombril."),
("Standing_Military_Press","developpe_militaire","Développé militaire","push","g","Épaules","reps",[6,10,14],"Fessiers et abdos serrés : pas de cambrure compensatoire."),
("Barbell_Curl","curl_barre","Curl barre","pull","g","Biceps","reps",[8,12,16],"Coudes collés au corps, pas de balancier du buste."),
("Barbell_Hip_Thrust","hip_thrust_barre","Hip thrust barre","legs","g","Fessiers","reps",[10,15,20],"Menton rentré, pause d'une seconde en extension complète."),
("Good_Morning","good_morning","Good morning","legs","g","Ischios · Lombaires","reps",[8,12,16],"Charge légère et mouvement de charnière de hanche."),
("Front_Barbell_Squat","front_squat","Front squat","legs","g","Quadriceps","reps",[5,8,12],"Coudes très hauts : si un coude tombe, la barre suit."),
("Close-Grip_Barbell_Bench_Press","dc_serre","Développé couché serré","push","g","Triceps","reps",[8,12,15],"Mains à largeur d'épaules, coudes près du corps."),

# ---------------- MATERIEL : ELASTIQUES ----------------
("Band_Pull_Apart","band_pull_apart","Band pull apart","pull","g","Arrière d'épaules","reps",[15,20,30],"Le meilleur antidote aux épaules enroulées par le bureau."),
("Lateral_Raise_-_With_Bands","elevations_elastique","Élévations élastique","push","g","Deltoïdes","reps",[12,18,25],"Tension constante : l'élastique durcit en fin de mouvement."),
("Band_Good_Morning","good_morning_elastique","Good morning élastique","legs","g","Ischios","reps",[12,18,25],"Charnière de hanche, dos plat du début à la fin."),
("Band_Skull_Crusher","skull_crusher_elastique","Skull crusher élastique","push","g","Triceps","reps",[12,18,25],"Seuls les avant-bras bougent, les coudes restent figés."),
("Band_Hip_Adductions","adductions_elastique","Adductions élastique","legs","g","Adducteurs","reps",[12,18,26],"Contrôle le retour, c'est là que le muscle travaille le plus."),
("Seated_Band_Hamstring_Curl","leg_curl_elastique","Leg curl élastique","legs","g","Ischios","reps",[12,18,25],"Amène le talon vers la fesse sans bouger la cuisse."),
("Face_Pull","face_pull","Face pull","pull","g","Arrière d'épaules · Trapèzes","reps",[12,18,25],"Tire vers le front en ouvrant les mains vers l'extérieur."),

# ---------------- ECHAUFFEMENT / MOBILITE ----------------
("Dynamic_Chest_Stretch","mob_pecs","Ouverture de poitrine","mob","hsg","Pectoraux · Épaules","time",[25,30,35],"Grands cercles de bras, de plus en plus amples."),
("Dynamic_Back_Stretch","mob_dos","Mobilité du dos","mob","hsg","Dos · Épaules","time",[25,30,35],"Enroule et déroule la colonne vertèbre par vertèbre."),
("Cat_Stretch","mob_chat","Chat-vache","mob","hsg","Colonne vertébrale","time",[25,30,40],"Synchronise : inspire en creusant, expire en arrondissant."),
("Iron_Crosses_stretch","mob_hanches","Iron cross","mob","hsg","Hanches · Lombaires","time",[25,30,40],"Allongé, bascule les jambes d'un côté à l'autre en contrôle."),
("Groin_and_Back_Stretch","mob_adducteurs","Ouverture des hanches","mob","hsg","Adducteurs · Dos","time",[25,30,40],"Respire profondément, relâche à chaque expiration."),
("All_Fours_Quad_Stretch","etir_quadriceps","Étirement quadriceps","mob","hsg","Quadriceps","time",[25,30,40],"Bassin en rétroversion pour sentir vraiment l'étirement."),
("Hamstring_Stretch","etir_ischios","Étirement ischios","mob","hsg","Ischios","time",[25,30,40],"Dos plat : penche depuis les hanches, pas depuis le dos."),
("Childs_Pose","etir_enfant","Posture de l'enfant","mob","hsg","Dos · Épaules","time",[30,40,50],"Respire dans le bas du dos, laisse tout retomber."),
("Calf_Stretch_Hands_Against_Wall","etir_mollets","Étirement mollets","mob","hsg","Mollets","time",[25,30,40],"Talon bien ancré au sol, jambe arrière tendue."),
("Chest_And_Front_Of_Shoulder_Stretch","etir_pecs","Étirement pectoraux","mob","hsg","Pectoraux","time",[25,30,40],"Avant-bras contre un montant de porte, tourne le buste."),
("Middle_Back_Stretch","etir_dos","Étirement du dos","mob","hsg","Dos","time",[25,30,40],"Pousse les mains loin devant en arrondissant le haut du dos."),
("Chin_To_Chest_Stretch","etir_nuque","Étirement nuque","mob","hsg","Nuque · Trapèzes","time",[20,25,30],"Sans forcer : le poids de la tête suffit."),
]

# Chemins relatifs : les images sont publiees avec la page.
# Une page publiee ne peut charger que ses propres fichiers ; un domaine
# exterieur est bloque sans message d'erreur. Le code garde l'URL distante
# en secours pour le fichier HTML autonome, ouvert hors ligne.
IMG_BASE = "img/"

# Un exercice realisable sans aucune charge est faisable sur les trois terrains :
# le street workout et la salle incluent toujours le poids du corps.
# Un exercice qui demande une barre fixe ou des barres paralleles existe aussi en salle.
NORMALIZE = {"h":"hsg", "hs":"hsg", "hg":"hsg", "s":"sg", "sg":"sg", "g":"g", "hsg":"hsg"}

out, missing, seen = [], [], set()
for row in E:
    slug, eid, name, cat, modes, muscles, typ, vals, tip = row
    modes = NORMALIZE.get(modes, modes)
    if eid in seen:
        print("!! DOUBLON:", eid); continue
    seen.add(eid)
    imgs = []
    if slug:
        d = INDEX.get(slug)
        if d is None:
            missing.append((eid, slug));
        else:
            imgs = [IMG_BASE + p for p in (d.get('images') or [])]
            if not imgs:
                missing.append((eid, slug + " (0 image)"))
    out.append({
        "id": eid, "name": name, "cat": cat, "modes": modes,
        "muscles": muscles, "type": typ, "val": vals, "tip": tip,
        "img": imgs, "src": slug or ""
    })

print("TOTAL EXOS:", len(out))
print("SANS PHOTO:", sum(1 for o in out if not o['img']))
if missing:
    print("SLUGS INTROUVABLES:", missing)
from collections import Counter
print("PAR MODE:", {m: sum(1 for o in out if m in o['modes']) for m in 'hsg'})
print("PAR CAT:", Counter(o['cat'] for o in out))

with open(OUT, 'w', encoding='utf-8') as f:
    f.write("const EXERCISES = " + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ";\n")
print("Ecrit:", OUT, os.path.getsize(OUT), "octets")
