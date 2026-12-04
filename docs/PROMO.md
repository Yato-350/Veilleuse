# Vidéos promo pour les réseaux

Trois vidéos verticales (1080×1920) prêtes à poster sur TikTok, Instagram Reels et YouTube Shorts, en français et en
anglais. Elles sont faites **uniquement avec le jeu** : ses images (filmées en jeu, pixel pour pixel), sa musique, ses
bruitages, ses textes et sa police. Elles viennent des trois vidéos de référence envoyées par l'auteur (A, B et C). Ce
document dit ce qu'on y a pris et ce qu'on a laissé, puis présente les trois scènes ajoutées au jeu et les trois
vidéos. Il donne aussi de quoi les publier et la façon de les refaire (`tools/promo/`).

## 1. Les vidéos de référence

### A — le visage qui change à chaque temps (16 s, verticale)

Du noir. Un fil rouge descend, une goutte tombe. Puis une tête rouge apparaît au centre de deux anneaux qui tournent en
sens contraires (des têtes aux yeux rouges dehors, des objets dedans). À chaque temps de la musique, la tête change de
visage : sourire, yeux multiples, mains qui montent sur les côtés… Trois fois, une image noire laisse voir une ligne de
signes rouges, un message codé.

**Ce qui accroche :**
- la boucle courte, regardée plusieurs fois de suite ;
- le défi implicite « combien de visages ? » ;
- le message caché dans des noirs trop courts pour être lus, qu'on met en pause pour le déchiffrer et qu'on commente.

**Ce qu'on en a fait :**
- la scène **Le manège de Dodo** (chapitre 6) ;
- la vidéo **V1**.

### B — le personnage qu'on supprime (88 s, 4:3)

Montage de fan d'un visual novel. D'abord, un viseur de caméra et des cadres rouges étiquetés sur ce que le personnage
regarde (« Freedom », « Heaven? », « NO ESCAPE », « ETERNAL SLUMBER »). Une étiquette est barrée d'une croix, et
« PLEASE » s'affiche avant un « NO » en friture. Puis le personnage devient une silhouette bleue, pendue à des fils rouges,
au-dessus de deux yeux géants. Il parle en rouge pendant qu'une commande efface son fichier : il argumente, supplie, se
coupe (« Wai— », « no »). Enfin, deux fenêtres système, chacune avec un bouton OK.

**Ce qui accroche :**
- le « méta » : le jeu sait qu'il est un jeu et le personnage sait qu'on le supprime ;
- la pitié mêlée de malaise ;
- la chute sèche sur des fenêtres système banales.

**Ce qu'on en a fait :**
- la scène **Le regard de Dodo** (Interlude III) ;
- la scène **L'effacement de dodo.chr** (Fichiers) ;
- la vidéo **V2**.

**Ce qu'on a laissé :** tout ce qui appartient au jeu d'origine. Ni ses personnages, ni ses répliques, ni son nom de
fichier : Dodo dit ses propres mots, ceux de *Veilleuse* (la culpabilité, Mina, la peur du noir).

### C — le film lent (25 s, format cinéma)

Lents travellings avant dans une salle de classe abandonnée : toiles d'araignée, une phrase griffonnée au tableau, une
peluche aux yeux-boutons. L'image passe peu à peu au noir et blanc, avec vignette, grain et lumière froide. Presque rien
ne bouge : la lenteur fait peur.

**Ce qu'on en a fait :** le style de la vidéo **V3** (bandes cinéma, poussées lentes, étalonnage froid et désaturé, gros
grain, fondus au noir). On n'a pas ajouté de scène au jeu pour C.

**Ce qu'on a laissé :**
- les jambes pendues dans le cadre (une image de pendaison) ;
- le couteau ;
- les personnages du jeu d'origine.

Règle du jeu : pas de méthode d'automutilation, pas de violence graphique sur Noa ni sur Mina.

## 2. Les trois scènes ajoutées au jeu (2.2)

| Scène | Où et quand | Ce qui se passe | Pour la tester |
|---|---|---|---|
| **Le manège de Dodo** (`scenes/carousel.ts`) | Chapitre 6, pendant la chute dans Dodo | Un fil rouge, une goutte, puis la tête de Dodo entre deux manèges sur la berceuse en mineur (musique `manege`, 120 BPM) : un visage par temps (32 temps). Trois noirs montrent **GARDE LA PILE** en morse rouge, un mot chacun ; le même morse est cousu sur une paroi de la couture. La musique s'arrête net, il te regarde, tout tombe. | `?debug=manege` (`&calm=1` : sans flashs) |
| **Le regard de Dodo** (`scenes/gaze.ts`) | Interlude III, retour au lit, une fois par partie | La chambre vue par la peluche : REC, viseur, cadres rouges sur ce qu'il surveille (PILE 3 %, AUBE ? barrée en NON, PAS DE SORTIE, 0:41, QUI ?, TOUJOURS LA NUIT), Noa (SOMMEIL 12 → 99 %, EN SÉCURITÉ), puis le prénom du joueur (« TOI AUSSI. »). En friture si `dodo.chr` est supprimé. | `?debug=script&name=interlude3_fin` (`&meta=endings:aube,deleted:dodo` : supprimé) |
| **L'effacement de dodo.chr** (`scenes/erase.ts`) | Fichiers (après une première fin), la première fois qu'on supprime `dodo.chr` | La commande se tape, la barre se remplit. Dodo, silhouette bleue pendue à six fils rouges au-dessus de deux yeux-boutons géants, supplie en rouge pendant que les fils cassent (« Tant que c'est sa faute, elle est encore un peu là. »). La barre attend à 99 %, puis « Attends— », « non ». L'écran se déchire, deux fenêtres : « dodo.chr a été supprimé. », « Tu peux dormir maintenant. ». De retour dans l'explorateur, un dernier « Dors. » tourne à la friture. | `?debug=files` |

Les trois respectent la règle des flashs : au plus trois changements par seconde. Avec **Réduire les flashs**, les noirs
sont remplacés par un morse discret, les visages se fondent l'un dans l'autre et la déchirure devient un fondu au noir.

## 3. Les trois vidéos

Toutes : 1080×1920, 30 images/s, H.264 + AAC 256 kb/s, son normalisé à −14 LUFS (le niveau des réseaux), crêtes sous
−1 dB, départ rapide (`faststart`). Les textes sont dans la police du jeu, agrandie sans flou, et restent dans la zone sûre (voir §4).

### V1 « Combien de visages ? » — 16 s, en boucle

| Temps | Image | Texte |
|---|---|---|
| 0–16 s | Le manège, carré central ×6, une petite poussée à chaque temps (toutes les 0,5 s) | En haut : **COMBIEN DE VISAGES ?** |
| 5,5 · 9,5 · 13,5 s | Les noirs : un mot de morse chacun (GARDE / LA / PILE ; en anglais KEEP / THE / BATTERY) | En bas : *Et un message caché. En morse.* · **VEILLEUSE** *Fais de beaux rêves.* |

**But :** les gens comptent, mettent en pause, reviennent en arrière et commentent la réponse ou le message. C'est le meilleur format pour la portée.

**Le son :** la deuxième passe de la musique `manege`. Sa réverbération retombe sur son propre début : la boucle n'a pas
de couture. On y ajoute la friture sur les noirs.

### V2 « dodo.chr » — 50 s, une histoire

| Temps (FR) | Partie | Image | Textes |
|---|---|---|---|
| 0–4,2 s | Accroche | L'explorateur de fichiers, `dodo.chr` choisi | *Le jeu me laisse supprimer le fichier du mouton.* — dodo.chr : *Tu ne peux pas m'effacer. Je suis dans tous les autres.* |
| 4,2–13,7 s | Le regard | Le regard de Dodo, une caméra qui se cale sur chaque cadre rouge | *D'abord, il m'a regardé.* |
| 13,7–17,9 s | Dodo | La chambre | *Tu vois ?* *Tu reviens toujours.* |
| 17,9–20,3 s | Noir | — | *Alors j'ai supprimé son fichier.* |
| 20,3–41,9 s | L'effacement | La commande (la caméra la suit), puis Dodo et les fils | En haut, en grand : *Suppression de dodo.chr… 37 %* et la barre ; en bas, ses huit suppliques ; les deux fenêtres ; *Dors.* qui tourne à la friture |
| 41,9–46,1 s | Le retournement | Le même regard, `dodo.chr` supprimé : tout est en friture | *Il est toujours là.* (en rouge) |
| 46,1–49,9 s | Fin | L'écran-titre | *Un RPG psychologique en pixel art.* · *Gratuit · navigateur et Android* · **Lien en bio** |

**But :**
- l'accroche « on peut supprimer un personnage » se comprend en deux secondes ;
- la supplique tient jusqu'au bout ;
- le retournement donne envie de jouer pour comprendre.

**Le son :**
- la berceuse de Dodo (`dodo`) sert de fil : elle joue tant qu'il regarde et s'arrête avec son fichier ;
- elle revient avec le retournement ;
- tout le reste est le son du jeu filmé avec l'image (bips du regard, voix de Dodo, fils qui cassent, battements de cœur).

### V3 « Il fait toujours nuit » — 30 s, une bande-annonce lente

Huit plans du jeu dans une bande 2:1, chacun une poussée lente, enchaînés par des fondus au noir. L'image est étalonnée
comme un vieux film. Les textes apparaissent en fondu, sans machine à écrire.

| Plan | Image | Texte |
|---|---|---|
| 1 | Le prologue : la chambre de Noa la nuit | *Il est 3 h 14.* |
| 2 | Le téléphone : Mina appelle | *Mina appelle.* |
| 3 | Interlude III : la chambre, Dodo sur l'oreiller | *Le mouton veille.* |
| 4 | Le regard : SOMMEIL qui monte | *Il te regarde dormir.* |
| 5 | L'hôpital (ch. 3) : les néons s'éteignent | — |
| 6 | La plage (ch. 5) : l'ombre qui se lève | — |
| 7 | Fin du chapitre 3 : Dodo | *Tant que c'est sa faute,* |
| 8 | Fin du chapitre 6 : ce qui descend au bout de ses fils | *elle est encore un peu là.* |
| noir | — | *Il fait toujours nuit.* |
| fin | L'écran-titre | comme V2 |

**But :** donner l'ambiance et la qualité du jeu. C'est la vidéo à épingler sur le profil. **Le son :** `void` (nappes et
cloches isolées), puis la berceuse de Dodo du plan 7 à la fin, et un battement de cœur sur le noir.

### Les fichiers

`tools/promo/make.sh` les écrit dans `promo-out/out/` :
- `v1-visages-fr.mp4` · `v1-visages-en.mp4` ;
- `v2-dodochr-fr.mp4` · `v2-dodochr-en.mp4` ;
- `v3-nuit-fr.mp4` · `v3-nuit-en.mp4`.

Les textes anglais :
- V1 : *HOW MANY FACES?*
- V2 : *This game lets me delete the sheep's file.* · *First, he watched me.* · *So I deleted his file.* ·
  *He's still here.*
- V3 : *It's 3:14 a.m.* · *Mina is calling.* · *The sheep keeps watch.* · *He watches you sleep.* · *It's always night.*

Les répliques du jeu viennent de sa propre traduction.

## 4. Publier

**Ordre conseillé :**
1. V1 d'abord : courte, en boucle, elle ne demande rien.
2. V2 deux ou trois jours après : c'est l'histoire.
3. V3 ensuite, à épingler en tête du profil.

Repostez la V1 en anglais quelques jours plus tard : les deux publics se recoupent peu.

**Couverture (image de miniature) :**
- V1 : un visage plein cadre, vers 2,2 s ;
- V2 : vers 2,5 s, l'accroche est écrite et Dodo répond ;
- V3 : le plan 4 (SOMMEIL 99 %), vers 11,5 s.

**Zone sûre :** l'interface des applis couvre le bas (description, sons, environ 350 px) et le bord droit (boutons,
environ 120 px). Tous les textes des vidéos tiennent entre y = 230 et y = 1560, et entre x = 60 et x = 1020. N'ajoutez pas de
texte dans l'appli par-dessus le bas de l'image.

**Son :** toute la musique est celle du jeu, composée par son code. Il n'y a donc pas de droits à gérer. Ne mettez pas
de son « tendance » par-dessus : il couvrirait la voix de Dodo et la berceuse. Laissez le son d'origine.

**Heures :** le soir (18 h–21 h) et le week-end ; l'horreur marche bien tard le soir (21 h–23 h). Ce sont des repères,
pas des règles : regardez ce que disent les statistiques après les premières vidéos.

**Avertissement :** mettez un avertissement de contenu en début de description (deuil, peur), comme le jeu le fait au démarrage.

### Descriptions prêtes à coller

**V1 (FR)**
> Combien de visages as-tu comptés ? 🐑 Il y a aussi un message caché… en morse. Indice : mets sur pause.
> *Veilleuse*, un RPG psychologique en pixel art, gratuit sur navigateur et Android. Lien en bio.
> #veilleuse #indiegame #pixelart #horrorgame #jeuindé #rpg #gamedev #morse

**V1 (EN)**
> How many faces did you count? 🐑 There's a hidden message too… in Morse. Hint: pause it.
> *Veilleuse*, a psychological pixel-art RPG, free in your browser and on Android. Link in bio.
> #veilleuse #indiegame #pixelart #horrorgame #rpg #gamedev #morsecode #creepy

**V2 (FR)**
> Ce jeu te laisse supprimer le fichier du mouton. Il n'est pas d'accord. 🗂️
> TW : deuil, peur du noir. *Veilleuse* : gratuit, navigateur et Android. Lien en bio.
> Si vous avez aimé OMORI ou Doki Doki Literature Club, celui-ci est pour vous.
> #veilleuse #indiegame #pixelart #horrorgame #psychologicalhorror #jeuindé #rpg #gamedev

**V2 (EN)**
> This game lets you delete the sheep's file. He doesn't agree. 🗂️
> TW: grief, fear of the dark. *Veilleuse* is free in your browser and on Android. Link in bio.
> If you liked OMORI or Doki Doki Literature Club, this one's for you.
> #veilleuse #indiegame #pixelart #horrorgame #psychologicalhorror #rpg #gamedev #indiedev

**V3 (FR)**
> Il est 3 h 14. Il fait toujours nuit. 🌙
> *Veilleuse*, un RPG psychologique en pixel art, inspiré d'OMORI et d'Undertale. Gratuit, navigateur et Android. Lien en bio.
> #veilleuse #indiegame #pixelart #rpg #horrorgame #jeuindé #gamedev #trailer

**V3 (EN)**
> It's 3:14 a.m. It's always night. 🌙
> *Veilleuse*, a psychological pixel-art RPG inspired by OMORI and Undertale. Free in your browser and on Android. Link in bio.
> #veilleuse #indiegame #pixelart #rpg #horrorgame #gamedev #trailer #indiedev

Les autres jeux ne sont cités que dans les descriptions, jamais dans les vidéos. Ce sont des repères pour le public, pas
des emprunts.

## 5. Refaire les vidéos (`tools/promo/`)

**Il faut :**
- les dépendances du projet (`npm ci`), avec le Chromium de Playwright ;
- `ffmpeg` ;
- Python 3 avec **Pillow** et **numpy**.

```bash
tools/promo/make.sh fr            # les trois vidéos en français
tools/promo/make.sh en v2         # seulement V2, en anglais
tools/promo/make.sh fr v3 --sheet # une planche de contrôle (promo-out/chk/) au lieu de la vidéo
REC=1 tools/promo/make.sh fr      # tout refilmer (après un changement du jeu : nouveau sprite de Noa…)
```

Tout va dans `promo-out/` (ignoré par git ; ailleurs avec `PROMO_OUT=…`). Les prises sont gardées d'une fois sur
l'autre : supprimez-en une pour la refaire.

| Fichier | Rôle |
|---|---|
| `rec.mjs` | Lance le jeu (Vite + Chromium), joue une tâche de `jobs/` et filme une image sur deux du canevas 320×180. Chaque image est datée par l'horloge audio, avec l'**état du jeu** à cet instant : scène, réplique affichée et combien de lettres, phase de l'effacement, progression… Il enregistre aussi tout le son. |
| `jobs/*.json` | Les prises : quelle page du jeu (`?debug=…`), quelles touches, quand. `{lang}` est la langue, `{you}` le prénom du joueur (« Toi », “You”). Une prise peut préparer la page (`setup`) : celle de l'effacement coupe la réplique rouge de Dodo en deux lignes, comme les sous-titres, car le cadre vertical est plus étroit que l'écran du jeu. Le jeu lui-même ne change pas. |
| `texts.mjs` | Écrit les textes dans la police du jeu, une image par ligne et une par lettre pour ceux qui se tapent. Les répliques de `texts/game.json` passent par la traduction du jeu (`tr`, `tf`) ; les légendes viennent de `texts/fr.json` et `texts/en.json`. Les lignes trop longues sont coupées là où elles se lisent le mieux (après une ponctuation). |
| `split.js` | Cette coupe, partagée par `texts.mjs` et la prise de l'effacement. |
| `common.py` | Ce que les montages partagent : prises, textes, caméra sur l'image du jeu, grain, son, ffmpeg. |
| `v1_visages.py`, `v2_dodochr.py`, `v3_nuit.py` | Les trois montages. |

**Les temps sont lus dans le jeu, pas écrits à la main :**
- le début du regard, du manège, du téléphone ;
- le moment où Dodo parle et où il se tait ;
- la supplique en cours et ce qui en est tapé ;
- les fenêtres de l'effacement.

C'est pour cela que le même montage marche en anglais, où les répliques n'ont pas la même longueur. Une prise refaite
après un changement du jeu se recale aussi toute seule.

**Ce qui reste réglé à la main :**
- les cadrages de la caméra (positions sur l'écran du jeu, qui ne dépendent pas de la langue) ;
- le choix des plans de V3.

Changer un texte : `texts/fr.json` ou `texts/en.json` pour les légendes ; les répliques suivent le jeu. Ajouter une
langue : un `texts/<langue>.json` et le prénom du joueur dans `rec.mjs` (`YOU`).

## 6. Pistes pour la suite

**D'autres vidéos avec le même kit**, chacune une prise et un montage court :
- « Combien de moutons ? » (`sheepcount.ts`) ;
- le téléphone où l'on supprime une conversation et où Dodo la remet ;
- le miroir de la salle de bain.

**Les cinématiques, une autre solution (proposition) :** pas de 3D ni de vidéos lourdes dans l'APK. On filmerait des
scènes du jeu en temps réel avec les outils de V3 : bandes cinéma, poussées lentes, étalonnage, grain et fondus, avec les
sprites du jeu dessinés plus grand pour les gros plans. La colline du chapitre 1 serait un bon premier essai. Tout reste
généré par le code, et léger. À décider : rien n'est fait tant que l'auteur ne l'a pas choisi.
