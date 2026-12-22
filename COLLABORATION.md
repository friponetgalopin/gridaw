# COLLABORATION

Journal de tout ce qui est fait sur le projet, en particulier les décisions techniques. Il sert à ne jamais se
poser deux fois la même question : le lire avant de commencer une session, ajouter une entrée à la fin.
La plus récente en haut. Une décision qui s'écarte d'un défaut de STACK.md (§5) est obligatoirement notée ici.

Format d'une entrée :

```
## AAAA-MM-JJ — sujet (qui)

- Fait : ce qui a changé, du point de vue de l'utilisateur puis des données (tables, routes, tâches).
- Décision : ce qui a été choisi — pourquoi — ce qui a été écarté.
- Question ouverte : ce qui reste à trancher, et par qui.
- À suivre : → TODO.md
```

<!-- entrées -->

## 2026-12-22 — Fenêtre fermée pendant un long silence (Claude, demandé par Eliott)

- Fait : réglage « Fermer après un silence » (panneau Vidéo, section Fenêtres), de « ≥ 1 colonne » à « jamais »
  (le défaut, comme avant). Pendant un silence au moins aussi long, la fenêtre de la piste (vidéo ou
  oscilloscope) se ferme, puis se rouvre à la note suivante, à la même place, et passe devant : l'ordre suit
  maintenant le début du passage en cours, plus la première note de la piste. Une vidéo rouverte montre d'abord
  sa dernière image vue, le temps que la bonne se décode.
- Données : `pause` (0 à 32, 32 = jamais) dans localStorage « gridaw:video ». Calcul : `plages` (video.js) réunit
  les sons d'une piste tant que le silence entre deux ne dépasse pas `pause` colonnes. Le silence entre la
  dernière note et la première du tour suivant ne compte pas : la fenêtre se ferme de toute façon en fin de
  boucle.

## 2026-12-21 — Réglages de la vidéo en panneau latéral, « seulement les pistes vidéo » (Claude, demandé par Eliott)

- Fait : tous les réglages de la fenêtre Vidéo (format et fond compris) passent dans un panneau à droite de
  l'image, rangé en sections comme le menu Alt+P : Image (format, fond), Fenêtres (seulement les pistes vidéo,
  vidéos entières ou plein cadre, échelle, arrondi, barre de titre et contour macOS), Placement (écart, distance à
  la précédente, marge), Export (résolution), puis « Revenir aux réglages d'origine ». L'en-tête ne garde que
  lecture, export et Fermer. Nouveau réglage « Seulement les pistes vidéo » : les pistes sans vidéo importée
  n'ouvrent plus de fenêtre ; s'il n'en reste aucune, l'écran vide le dit et dit comment en avoir.
- Données : `seulesVideos` dans localStorage « gridaw:video » avec les autres réglages.
- Décision : 1280 px pour les images des vidéos importées, pas pour l'instant (Eliott).

## 2026-12-21 — Fenêtres refermées après la dernière note, réglages avancés de la vidéo (Claude, demandé par Eliott)

- Fait :
  - En lecture, une fenêtre (vidéo ou oscilloscope) s'ouvre au début de la première note de sa piste et se referme
    à la fin de sa dernière. Pour ramener une vidéo devant : la jouer sur une autre piste, qui s'ouvre plus tard.
    À l'arrêt, toutes les fenêtres restent visibles (on voit la composition).
  - « Réglages des fenêtres et de l'export » (dépliable sous l'en-tête de la fenêtre Vidéo) : résolution de
    l'export (720p, 1080p, 1440p, 4K) ; vidéos entières dans l'image ou qui la remplissent ; échelle des fenêtres
    (10 à 100 % de cette taille de référence ; un oscilloscope suit, 300 de large à 60 %) ; écart entre fenêtres et
    distance à la précédente (les deux règles de placement, 0 = aucune contrainte) ; marge au bord ; arrondi ;
    barre de titre et contour macOS (ombre comprise) ; « Revenir aux réglages d'origine ».
  - Une vidéo remplit toujours sa fenêtre, recadrée au centre (avant : entière sur fond noir si la fenêtre n'avait
    pas son format).
  - Plein écran façon montage : remplissent l'image, échelle 100 %, marge 0, arrondi 0, écart 0, distance 0, sans
    barre de titre. Chaque vidéo prend alors toute l'image, la dernière ouverte devant.
- Données : tout dans localStorage « gridaw:video » (par appareil, pas dans le projet), validé et borné à la
  lecture (reglages-video.js). Changer le format, la marge ou les règles de placement retire toutes les places ;
  changer la taille ne replace que les fenêtres touchées. Bitrate de l'export proportionnel au nombre de pixels
  (8 Mbit/s en 1080p, 32 en 4K).
- Question ouverte : les images des vidéos importées font 640 px au plus de côté ; en plein écran 1080p elles
  sont floues. Passer à 1280 multiplierait par 4 le poids (≈ 300 Mo pour 2 minutes) : à décider par Eliott.

## 2026-12-21 — Export vidéo, vidéos importées à 24 images/s (Claude, demandé par Eliott)

- Fait :
  - « Exporter la vidéo » (fenêtre Vidéo) : enregistre la fenêtre telle qu'elle joue, image et son du master, sur
    deux tours de boucle depuis la colonne 1, puis télécharge `gridaw-AAAA-MM-JJ.mp4` (H.264, si le navigateur sait
    l'écrire) ou `.webm`. 1080 points sur le petit côté (1920 × 1080 en 16:9), jusqu'à 60 images/s. Pendant
    l'export : lecture, format et fond bloqués, compteur « Enregistrement : 1,3 s sur 4,3 s » ; le bouton devient
    « Annuler l'export ». Fermer la fenêtre ou masquer l'onglet annule (rien n'est téléchargé), avec un message.
  - Vidéos importées : 24 images par seconde au lieu de 12 (extraction lue ×2 au lieu de ×3, 6 images décodées
    d'avance). Les vidéos déjà importées restent à 12 : les réimporter pour en profiter.
- Flux de l'export :
  ```
  clic → lecture arrêtée puis relancée à la colonne 1 ; sortie du compresseur (audio.js, g.comp) → MediaStreamDestination
  canvas de la fenêtre (dessiné à l'échelle 1,5) → captureStream(60) ─┐
  son du master ─────────────────────────────────────────────────────┴→ MediaRecorder → Blob → téléchargement
  ```
  Rien ne part vers le serveur. Pendant l'export, la position de lecture ne retire pas le retard de la carte son
  (`position(true)`) : l'image colle au son enregistré, pas à celui qu'on entend.
- Décision : enregistrement en temps réel plutôt qu'un rendu image par image hors ligne : le navigateur n'a pas
  d'encodeur vidéo simple à piloter image par image partout (WebCodecs + un multiplexeur MP4 serait une
  dépendance) ; prix : l'onglet doit rester visible, et un ordinateur lent perd des images. Pas de queue après les
  deux tours (la vidéo boucle proprement). Pas de MP4 en VP9 (illisible dans QuickTime) : WEBM à la place.

## 2026-12-20 — Vidéos importées (Claude, demandé par Eliott)

- Fait :
  - « Importer un son ou une vidéo » (menu ⋮) prend aussi MP4, WEBM, MOV… (ce que lit le navigateur), 2 minutes
    et 300 Mo au plus. Dans la feuille, une vidéo est un sample comme un autre : son son, posé sur une nouvelle
    piste au nom du fichier. Sans piste son, un silence de sa durée (on la place et on la découpe quand même).
  - Dans la fenêtre Vidéo, la piste qui joue une vidéo montre son image au lieu de l'oscilloscope, à l'instant
    que joue le sample : note = vitesse (do 3 = vitesse d'origine, glissés compris), start = où dans la vidéo.
    Quand le sample se tait (autre onde, case vide, fin de la vidéo), l'image reste sur la dernière vue. À l'arrêt :
    la dernière vue, sinon la première que la piste jouera.
  - Taille d'une fenêtre vidéo : 60 % de la plus grande taille où la vidéo tiendrait dans l'image (largeur ou
    hauteur, la plus petite des deux), plus la barre de titre. Placement : mêmes règles que les oscilloscopes,
    calculées sur les centres et la taille moyenne des deux fenêtres ; sans place libre (trois grandes vidéos),
    le tirage qui enfreint le moins de règles sur 50.
- Données et flux :
  ```
  fichier vidéo → <video> muet caché, lu ×3 (films.js, requestVideoFrameCallback)
     ├─ une image JPEG tous les 1/12 s, 640 px au plus de côté, qualité 0,6 → IndexedDB « gridaw » v2, magasin « films »
     └─ son : decodeAudioData du fichier → WAV → magasin « sons » → sample du projet { nom, cle, fichier, tempo, temps }
  fenêtre Vidéo : position de lecture → lectures + note (courbes.js) → instant (samples.js) → n° d'image → décodée
     (createImageBitmap, 48 gardées, 3 d'avance) → canvas
  .gdw : nouvelle section « films » { clé: { fps, largeur, hauteur, images: [JPEG base64…] } }
  ```
  Rien ne part vers le serveur. CSP : `media-src 'self' blob:` ajouté (la vidéo est lue depuis une URL blob locale).
  Le lien n'emporte pas les images, comme les sons importés : seul le .gdw.
- Décision : images extraites plutôt qu'un `<video>` piloté en direct : une image exacte à n'importe quelle vitesse
  et à chaque saut de start, sans attendre un `seek`. Prix : environ 30 Ko par image, 12 images par seconde
  (≈ 40 Mo pour 2 minutes), une extraction d'un tiers de la durée de la vidéo.
- `instant` (samples.js) intègre maintenant la note pendant la lecture : l'aperçu des cases suit aussi un glissé de
  note (avant : la note au début de la lecture seulement).

## 2026-12-20 — Ligne start et forme des samples étirée (Claude, demandé par Eliott)

- Fait :
  - nouveau paramètre « start » (Alt+P, T ; famille Base) : où lire un sample, en colonnes du sample (1 = son
    début), décimales permises (2,5 ; Maj+Alt+↑/↓ par 0,25). Chaque partie posée de la ligne fait sauter la lecture
    à sa valeur, à son début ; une partie qui couvre le début du son le fait démarrer là ; sinon on lit depuis 1 et
    on continue. La colonne du sample suit sa propre grille : le tempo de sa zone (sample calculé) ou celui de la
    feuille à l'import (son importé, gardé dans le projet : `tempo`, `temps`). Sans effet sur une onde.
  - une case de sample dessine ce qu'elle joue, étiré sur toute sa largeur (une barre de crête tous les 3 px,
    zoom compris), start et note compris : modifier start décale la forme tout de suite. Rien après la fin du sample.
- Données : `lignes.start` comme les autres lignes (le lien la porte) ; les nombres à décimales sont gardés au
  millième (`arrondir`, modele.js). Flux : ligne start → `lectures` (courbes.js) → la lecture (`src.start(t0,
  décalage)`, audio.js) et l'aperçu (`apercu`, samples.js, table de crêtes par blocs de 256 échantillons) → rendu.js.
- Décision : une valeur qui glisse dans une partie start ne fait pas glisser la lecture (seule la valeur au début
  de la partie compte) ; pas de lecture à l'envers ni d'étirement au tempo.

## 2026-12-20 — Samples figés, sons importés, fichier .gdw (Claude, demandé par Eliott)

- Fait :
  - un sample calculé (Alt+A) est gardé en WAV dans ce navigateur (IndexedDB « gridaw », magasin « sons », clé
    du sample) : au rechargement il est relu tel quel, plus recalculé, et une retouche du moteur ne le change
    plus (figé comme un vrai enregistrement). Le projet garde ses pistes d'origine pour le lien, qui ne peut pas
    porter l'audio ; chez qui ouvre le lien, il est recalculé une fois puis gardé.
  - « Importer un son » (menu ⋮) : MP3, WAV, OGG, M4A, FLAC (ce que décode le navigateur), 30 Mo et 5 minutes au
    plus. Il devient un sample sur une nouvelle piste au nom du fichier, au début de la case sous le curseur, sur
    autant de colonnes qu'il dure (coupé à la fin de la boucle). Gardé tel quel dans le navigateur.
  - Ctrl+S (« Enregistrer en .gdw ») télécharge `gridaw-AAAA-MM-JJ.gdw` ; Ctrl+O (« Ouvrir un fichier .gdw »)
    l'ouvre à la place de la feuille (Ctrl+Z la rend). Format : JSON `{ gridaw: 1, projet, sons: { clé: { type,
    donnees (base64) } } }` ; WAV pour un sample calculé, le fichier d'origine pour un son importé.
  - Un lien dont des sons importés manquent : message, les cases restent muettes.
  - Bug corrigé : sampler toute la boucle (Ctrl+A, Alt+A) retirait la dernière case de la copie
    (`changerLongueur` à longueur égale) ; le lien était refusé au rechargement.
- Flux : fichier choisi → décodé par le navigateur (decodeAudioData) → sample du projet + son dans IndexedDB →
  .gdw à l'enregistrement. Rien ne part vers le serveur ; la CSP n'a pas bougé (base64 décodé par atob, pas fetch).
- Décision : WAV pour les samples calculés (le navigateur n'encode pas le MP3 ; une bibliothèque de 150 Ko pour ça
  plus tard si les .gdw pèsent trop). Pas de glisser-déposer (non demandé).
- Onglets (idée d'Eliott, non faite) : plusieurs feuilles indépendantes ouvertes dans un seul gridaw. Bonne idée
  si un onglet peut devenir un sample d'un autre et se remplacer quand on le resample ; sinon deux onglets Chrome
  font pareil. Attention : deux onglets Chrome écrivent aujourd'hui la même sauvegarde locale.

## 2026-12-20 — Oscilloscopes à l'échelle du volume ; fenêtres de la vidéo moins collées (Claude, demandé par Eliott)

- Fait : plus de gain automatique. La hauteur suit le niveau (proportionnelle pour un son faible), adoucie par un
  tanh pour qu'un son fort approche des bords sans les toucher (90 % au plus ; un kick de crête 0,3 : 75 %).
  Vaut pour le panneau et la vidéo (`tracerOnde`, panneau.js).
- Vidéo : le tirage d'une place recommence (50 essais au plus) si la fenêtre a moins d'une demi-fenêtre d'écart
  avec une autre dans les deux sens, ou si elle tombe à moins d'un tiers du petit côté de l'image de la fenêtre
  ouverte juste avant. Au-delà de 50 essais, la dernière place tirée est gardée.

## 2026-12-20 — Vidéo : une fenêtre par piste avec son oscilloscope (Claude, demandé par Eliott)

- Fait : un bouton clap en haut à droite ouvre « Vidéo » et lance la boucle. Chaque piste (pas les groupes) ouvre
  une fenêtre façon macOS (trois feux, nom en gris au centre, arrondi de 10, barre et contour gris, ombre
  portée) à sa première note ; elle montre l'oscilloscope de la piste, sans marge, jusqu'à la fin de la boucle,
  puis tout recommence. La dernière ouverte passe devant (à colonne égale, la piste la plus basse). Position
  tirée au hasard à l'ouverture et à chaque changement de format, toujours à 8 points du bord au moins. À l'arrêt,
  toutes les fenêtres restent affichées (on voit la composition). Fermer (ou Échap) arrête la lecture.
- Format 16:9, 9:16, 1:1 ou 4:5 (petit côté de 720 points, fenêtre de 300 × 178) et couleur de fond :
  `localStorage["gridaw:video"]`, par appareil, pas dans le lien. Rien ne part vers le serveur.
- Flux : lecteur (audio.js) → sonde de chaque piste (AnalyserNode, déjà là pour le panneau) → video.js lit la
  position de lecture et les formes d'onde à chaque image → un seul canvas. Le tracé de l'oscilloscope est partagé
  avec le panneau (`tracerOnde`, panneau.js).
- Décision : tout dans un canvas plutôt qu'en fenêtres HTML, pour pouvoir l'enregistrer plus tard
  (captureStream). Police du titre : celle du système (San Francisco sur Mac), Barlow ailleurs. Pas d'export.

## 2026-12-20 — Bitcrush et sidechain plus forts ; exemple et tutoriel (Claude, demandé par Eliott)

- Fait : le bitcrush tient chaque valeur 16 échantillons (2,8 kHz au lieu de 44,1) puis l'arrondit par paliers de
  1/32 (au lieu de 1/64). Un son de volume 50 bitcrushé à 100 s'écarte de 53 % du son sec, contre environ 10 %
  avant. Le sidechain à 100 coupe le son au début de chaque temps, le tient au fond 20 % du temps, puis remonte
  en courbe (un quart du niveau à mi-temps).
- Boucle d'exemple et tutoriel avancé, toujours identiques : bitcrush 50 sur Drums, unison 40 sur Arp, delay de
  Arp à 100 (70 avant). Tutoriel rejoué au clavier jusqu'au bout (52 étapes).
- Données : `exemple.js` (le lien de la boucle) et `etapes.js`. Rien de stocké en plus, rien ne part vers le serveur.
- Décision : la tenue est faite avec des nœuds natifs (un train d'impulsions qui multiplie le signal, puis une
  convolution par 16 uns), pas avec un AudioWorklet : il aurait fallu charger un module de façon asynchrone avant
  chaque lecture, chaque sample et chaque export. Un son très faible (crête sous 0,016) bitcrushé à 100 se tait.

## 2026-12-20 — Zoom horizontal de la timeline (Claude, demandé par Eliott)

- Fait : en bas à droite, un curseur de 15 à 300 % avec − et + ; Ctrl+molette zoome autour de la souris (la
  colonne sous le pointeur reste en place). En dessous de 22 px par colonne, les numéros et les traits des
  subdivisions s'effacent, seuls les temps restent marqués ; une partie de case trop étroite (22 px ou moins)
  n'affiche plus sa valeur, la courbe et la barre de formule la montrent toujours.
- Données : `--col` posé sur `.cadre` (la feuille et la tête de lecture le lisent), classe `serre`, et
  `localStorage["gridaw:zoom"]` (par appareil, pas dans le projet ni dans le lien). Rien ne part vers le serveur.
- Décision : largeur de texte masquée par une requête de conteneur CSS sur chaque partie, sans calcul en JS.

## 2026-12-20 — Oscilloscope par piste dans le panneau (Claude, demandé par Eliott)

- Fait : sous le nom de la piste (ou du groupe) sous le curseur, un oscilloscope à sa couleur : la forme d'onde
  qu'elle sort, à chaque image pendant la lecture, un trait plat à l'arrêt. Déclenché sur un passage par zéro
  montant (la forme tient en place), gain automatique lissé (un son faible se voit aussi). Les mini-courbes de
  chaque paramètre sont retirées du panneau pour lui faire la place ; la liste des valeurs reste.
- Flux : audio.js pose une sonde (AnalyserNode, 2048 points, sans sortie) sur le bus de chaque piste et la sortie
  de chaque groupe, au même endroit que leur branchement (avant réverb et delay, après le volume de piste) ;
  commandes.js, dans la boucle de la tête de lecture, lit la sonde de la piste du curseur ; panneau.js dessine
  dans un seul canvas, déplacé d'un redessin du panneau à l'autre. Rien n'est enregistré.

## 2026-12-20 — Boucle d'exemple : la distorsion passe de Drums à Snare (Claude, demandé par Eliott)

- Fait : dans la boucle d'exemple, Drums n'a plus de distortion (reste reverb 6 et delay 5) ; Snare a une ligne
  distortion à 30 sur toute la boucle. Le lien de `exemple.js` est réencodé (décodé, modifié, `encoder`, relu).
- Fait : le tutoriel avancé suit (52 étapes) : une étape « distortion à 30 sur Snare » après la duplication de la
  snare ; l'étape Drums ne demande plus que reverb et delay. Rejoué de bout en bout dans le navigateur.

## 2026-12-20 — Unison, vibrato, sidechain, bitcrush ; distorsion plus forte (Claude, demandé par Eliott)

- Fait : quatre paramètres de plus dans Alt+P, rangés en familles (Base, Voix, Filtre, Effets) :
  - unison (U) : cinq voix désaccordées (jusqu'à ±50 cents) et ouvertes en stéréo ; le niveau est compensé
    (1/5 à l'unisson, 1/√5 une fois décalées). Pas sur le bruit (cinq copies du même bruit font un peigne).
  - vibrato (I) : un oscillateur lent, un cycle par colonne, sur le désaccord de chaque source ; 100 = ±1 demi-ton.
  - sidechain (S) : le volume plonge à chaque temps et remonte sur 70 % du temps ; 100 = plongée complète.
  - bitcrush (C) : le signal en escalier (64 paliers sur ±0,5), mélangé au son sec selon la valeur.
  Unison et vibrato touchent chaque voix : pas sur un groupe. Sidechain et bitcrush vont aussi sur un groupe
  (bus.js) ; les courbes de groupe passent de 50 à 200 points par seconde pour le creux du sidechain.
- Fait : distorsion plus forte : attaque ×28 au lieu de ×8, part saturée jusqu'à 0,6 (0,35), son sec qui
  s'efface plus vite. Mesuré sur une saw : à 100, 0,29 de niveau contre 0,087 avant (×3,4) ; à 30, ×2,3.
- Données : quatre clés de plus dans PARAMS (`unisson`, `vibrato`, `pompe`, `crush`), lignes comme les autres
  dans le lien ; les anciens liens restent valides. Rien côté serveur.
- Attention : la boucle d'exemple et ses samples (recalculés à l'ouverture depuis leur source) sonnent plus
  saturés : kick (30), basse (40), arpège (80), hat (100 au début). À réécouter, et baisser si besoin.
- Test : `tests/test_navigateur_effets.py`.

## 2026-12-19 — Police « industrielle », pads de l'accueil (Claude, demandé par Eliott)

- Fait : DM Mono et Inter retirées. Big Shoulders (condensée d'affiche) pour le nom, les titres et les noms de
  pistes ; Barlow Condensed pour les cases, la barre de formule et les réglages ; Barlow pour l'interface et les
  textes. Toutes OFL, vendorisées (`vendor.toml`, licences dans `app/static/fonts/OFL-*.txt`). Variables :
  `--font-sans`, `--font-cases`, `--font-titre` (`--font-mono` n'existe plus).
- Décision : Big Shoulders n'a ni chiffres à chasse fixe ni « 1 » alternatif (« A1 » s'y lit « Al ») : elle ne va
  pas dans les cases, Barlow Condensed (chiffres tabulaires, « 1 » à drapeau) y garde le même esprit DIN.
  Choisie parmi 13 propositions capturées (Archivo, Bricolage, Instrument, Chakra Petch…).
- Fait : les quatre boutons de l'accueil sont quatre pads de même taille (grille 2 × 2, rangées égales), chacun
  avec la barre de couleur d'une piste, une icône et deux lignes de sous-titre pour aligner les titres.

## 2026-12-19 — Accueil, barre en icônes, subdivisions libres, raccourcis courts (Claude, demandé par Eliott)

- Fait : à la première visite (pas de feuille enregistrée, pas de lien), une fenêtre d'accueil s'ouvre sur la feuille
  floutée : « gridaw », « Un tableur musical. », une mini feuille qu'une tête de lecture parcourt en boucle (rien
  si le mouvement réduit est demandé), et quatre choix : Tutoriel, Tutoriel avancé, Mode libre (ferme, comme Échap
  ou un clic à côté), Boucle d'exemple. Elle remplace l'ouverture automatique du tutoriel ; elle se rouvre par
  « Accueil » dans le menu ⋮. Le nombre d'étapes affiché vient de `etapes.js`.
- Fait : la barre du haut = lecture (rond, icône seule), tempo, colonnes, subdivisions (icône + nombre, sans cadre
  tant qu'on n'y touche pas ; nom au survol et pour les lecteurs d'écran), « gridaw » au centre, menu ⋮ à droite
  (Accueil, les deux tutoriels, Boucle d'exemple, Sampler la sélection, Raccourcis clavier).
- Fait : « binaire / ternaire » devient « subdivisions », un nombre de colonnes par temps de 1 à 16 (comme les pas
  par temps de FL Studio). Même champ `temps` du projet ; `partage.valider` accepte 1 à 16, 4 sinon : les anciens
  liens (3 ou 4) restent bons.
- Fait : libellés des raccourcis raccourcis au plus court (« dupliquer », « sampler la sélection »…).
- Bug : Alt+→ sur une case fusionnée de deux colonnes laissait le curseur sur la case d'après. `changement()`
  recentre déjà curseur et ancre dans la case déplacée, puis `glisser` ajoutait encore la colonne. Il part
  maintenant des places d'avant le décalage (vaut aussi pour Alt+D). Test : `tests/test_navigateur_page.py`.
- Décision : l'accueil n'apparaît qu'à la première visite (CLAUDE.md : fenêtre d'explication mémorisée), pas à
  chaque visite, pour ne pas gêner qui revient travailler sa feuille.

## 2026-12-19 — Le tutoriel avancé refait la boucle d'exemple (Claude, demandé par Eliott)

- Fait : le tutoriel avancé (51 étapes) remplace l'ancien. Il repart d'une feuille vide et reconstruit la boucle
  d'exemple : tempo 110 et 32 colonnes ; kick en deux couches (Corps, Clic), groupé, distordu, samplé en S1 puis
  les couches supprimées ; snare en deux couches samplée en S2, puis le rim tiré de la même snare (S3) ; hat ;
  groupe Drums ; basse avec le lowpass qui s'ouvre à chaque colonne ; arpège dans un seul long son. Chaque étape
  vérifie le projet (`ok`) et renomme la piste créée (« Piste 2 » → « Timbre », « S1 » → « Kick »…). Rien n'est
  écrit en plus : la progression reste dans `localStorage` (`gridaw:tuto`), le projet dans le hash et `gridaw:projet`.
- Fait : Entrée dans les champs Tempo et Colonnes rend la main à la feuille ; le renommage automatique touche aussi
  les pistes « S<n> » des samples.
- Décision : les ondes se choisissent en écrivant leur nom (« noise ») dans le tutoriel : avec des samples, Alt+↑/↓
  fait défiler aussi les samples et « deux fois Alt+↓ » ne tombait plus sur noise.
- À suivre : une progression enregistrée de l'ancien tutoriel avancé (« avance:N ») pointe sur une autre étape.

## 2026-12-18 — Boucle d'exemple d'Eliott, DM Mono partout, contours de cases, tutoriel sans écoutes (Claude, demandé par Eliott)

- Fait : la boucle d'exemple est celle d'Eliott (32 colonnes, 110 bpm : kick, snare, rim et hat samplés dans
  Drums, Bass, Arp). `exemple.js` garde son lien de partage (le texte après « # »), décodé et validé au clic sur
  « Boucle d'exemple » comme un lien reçu ; s'il échoue, la feuille ne bouge pas et un message le dit. Seul changement : « Piste 7 » renommée « Arp ».
  Les tests qui s'appuyaient sur l'ancienne boucle utilisent la nouvelle.
- Fait : le tutoriel rapide perd ses 11 étapes « écoute » (26 étapes) ; la première dit de laisser tourner la boucle.
- Décision : police mono DM Mono (OFL, @fontsource/dm-mono 5.3.1, graisses 400 et 500) à la place d'IBM Plex Mono,
  et pour toute l'interface. Inter reste pour les phrases à lire (tutoriel, aide, états vides). Maison Mono et
  GT Pressura Mono, demandées, sont payantes (licence web) : écartées. Comparées dans la feuille : DM Mono (la plus
  proche de Maison Mono), Space Mono (rétro, gras lourd), Martian Mono (trop large, la barre passe sur deux
  lignes), Fragment Mono (une seule graisse).
- Fait : un sample ne montre plus que sa forme dans la case d'onde (son nom reste dans la barre du haut et pour
  les lecteurs d'écran). L'aire sous la courbe n'a plus de trait ; chaque partie posée est entourée d'un
  rectangle fin. Le liseré gauche des cases d'onde est retiré (la bande de couleur du nom de piste reste).
- Bug : sur téléphone, un message long dans la barre d'état élargissait toute la page ; la grille est bornée et
  le message passe à la ligne.

## 2026-12-18 — Défilement au curseur, Alt+… après un clic sur un bouton (Claude, demandé par Eliott)

- Fait : Ctrl+←/Origine amenaient la case sous la colonne des noms (collante) : `scroll-padding` sur `.cadre`
  (largeur des noms à gauche, une ligne en haut), et `scrollIntoView` la montre en entier.
- Fait : après un clic sur un bouton (barre, tutoriel, panneau), les Alt+… allaient à Chrome. Ils reviennent à la
  feuille, qui reprend le focus ; un champ (tempo, nom) garde ses touches, un bouton garde Espace et Entrée.
  Limite : si le focus est dans la barre d'adresse de Chrome, la page ne reçoit rien.

## 2026-12-18 — Plusieurs valeurs par case, plus de glissé/escalier, courbe remplie (Claude, demandé par Eliott)

- Décision (Eliott) : une partie tient une valeur (statique) ou plusieurs, tapées séparées d'un espace
  (`100 30 0`, `B3 G1`). Elles glissent toujours, en ligne droite : la première au début de la partie, la dernière
  à la fin, les autres réparties entre les deux. Pour un saut, on splitte : d'une partie à l'autre, la valeur
  saute. Le mode glissé/escalier et Alt+M (M en zqsd) disparaissent. Une onde reste une seule valeur.
- Fait : splitter ou couper une pente garde le son (chaque moitié reçoit son bout de pente). Fusionner : un vide
  prolonge la dernière valeur de la pente d'avant. Alt+↑/↓ monte toutes les valeurs d'une pente.
- Données : `Partie.v` peut être une liste de 2 à 8 nombres ; `Ligne.mode` supprimé ; projet en v5. Un lien
  d'avant (v4 et moins) : dans une ligne qui glissait, les valeurs d'une même case deviennent une seule pente ; les
  glissés d'une case à l'autre (le filtre des Drums d'avant, par exemple) deviennent des paliers.
- Dessin : le dégradé de fond est remplacé par l'aire sous la courbe de chaque partie posée (nombres et notes),
  bordée d'un trait fin ; l'onde garde son aplat. Une valeur trop longue pour sa case finit en « … ».
- Menu Alt+P : petits titres Base (volume, note), Filtre (lowpass, highpass, resonance), Effets (le reste).
- Tutoriels réécrits : 37 et 27 étapes, kick avec `C3 C1`, snare `50 0`, corps `B3 C2 G1`, clic `80 0` splitté.

## 2026-12-18 — Volume 50 par défaut, sample au même volume que la sélection (Claude, demandé par Eliott)

- Fait : le volume par défaut d'un son passe de 40 à 50. Un sample joué à volume 50 sort au même niveau que la
  sélection d'où il vient (mesuré : sine seule identique, groupe Drums de l'exemple +5 %).
- Comment : le rendu du sample s'enregistre à l'entrée du master (gain 1, sans compresseur, plus de normalisation
  au pic). À la lecture, le sample passe par un gain qui annule volume 50, niveau des voix et bus de piste à 80
  (`UNITE_SAMPLE` dans audio.js) : sample + volume 50 + piste 80 = la sélection telle qu'elle sortait.
- Limites : le sample garde les effets de groupe ; posé dans le même groupe, il les reçoit deux fois. Les sons sans
  ligne volume jouent 2 dB plus fort qu'avant (anciens liens compris).

## 2026-12-18 — Tutoriel avancé, jeu zqsd, Alt+D duplique, noms anglais (Claude, demandé par Eliott)

- Noms : les ondes s'appellent sine, triangle, square, saw, noise ; les effets lowpass, highpass, resonance, pan,
  distortion, reverb, delay. Le texte reste en français. Dans l'exemple : Drums et Hi-hat. Les identifiants dans
  les données ne changent pas (sin, bru, filtre, passehaut, echo…) : les liens d'avant s'ouvrent tels quels.
  Taper une onde : son nom anglais ou son début (« n » pour noise) ; les lettres s t c d b ne marchent plus.
- Menu Alt+P : chaque ligne montre sa lettre (N note, V volume, L lowpass, H highpass, Q resonance, P pan,
  D distortion, R reverb, E delay), sans valeur par défaut ; la lettre l'ajoute tout de suite.
- Alt+D duplique les colonnes sélectionnées juste à leur droite, comme Ctrl+B dans FL Studio ; la sélection passe
  sur la copie pour dupliquer encore. La recopie de la première case est retirée.
- Jeu de touches au choix, dans la fenêtre des raccourcis (mémorisé dans `localStorage gridaw:clavier`) :
  classique (Alt+lettre, flèches) ou zqsd (une lettre : Z Q S D bouger, E/A monter/baisser, W/X décaler, T
  splitter, F fusionner, B dupliquer, M courbe, R sampler, N P G O C comme avant, K supprimer ; Entrée ou un
  chiffre ouvre la saisie). Les Alt+lettre marchent aussi en zqsd. Les textes sont écrits en classique et chaque
  raccourci est montré traduit (touches.js) ; le tutoriel ajoute « Entrée puis » devant « écris ».
  Lettres choisies pour l'AZERTY : E et A encadrent Z, W et X sont sous Q et S, B comme Ctrl+B, R comme record,
  K comme kill. Écarté : Ctrl+ZQSD (Ctrl+Z annule, Ctrl+Q ferme le navigateur sous Linux).
- Tutoriel : la snare va de 50 à 0. Tutoriel avancé (28 étapes, bouton « Tutoriel avancé ») : un kick en deux
  couches d'après les recettes de synthèse courantes (corps sine de B3 à G1 en glissé, volume 100 → 0 ; clic de
  noise très court, highpass 70), groupés, un peu de distortion sur le groupe, repli et dépli, sample du groupe,
  couches supprimées, S1 dupliqué en boîte à rythmes, snare, groupe Drums avec un lowpass qui s'ouvre.
  Progression gardée comme « base:12 » ou « avance:3 » dans `gridaw:tuto` (l'ancien format « 12 » reste lu).
- Corrigé : remplacer la feuille par une identique (un tutoriel sur une feuille neuve, la boucle d'exemple deux
  fois) laissait les lignes de l'ancienne feuille en mémoire ; les touches écrivaient dedans. `muter` voit
  maintenant le changement d'objet. La lettre choisie dans le menu Alt+P n'ouvre plus la saisie derrière lui.

## 2026-12-18 — Tutoriel depuis rien, sampler sur une piste, touches dessinées, fonctions retirées (Claude, demandé par Eliott)

- Tutoriel : part d'une feuille à une piste vide (onde seule) et avance en 40 petites étapes, avec une écoute
  (Espace) après chaque changement audible. Il dit que C3 est le do3. La copie d'un son (Ctrl+C) valide aussi une
  étape. Fin : « Ta boucle reste dans ce navigateur ». La feuille de départ (`nouveauProjet`) est cette piste vide.
- Sampler (Alt+A ou bouton) : crée une piste nommée S1, S2… avec le sample posé sur une seule case aux colonnes
  sélectionnées ; le curseur y va. Le son du sample est ramené à une crête de 1, comme une onde : à volume égal il
  sonne aussi fort qu'un sinus. Avant, il gardait le volume de ses pistes et repassait par un second volume
  (40 par défaut) : environ 30 dB plus bas, d'où « pas de son ».
- Alt+A ne marchait pas en AZERTY : depuis la refonte, la lettre venait de la position physique (code KeyQ pour la
  touche A ; Ctrl+Z était touché aussi). Elle vient maintenant du caractère tapé, puis de la disposition du clavier
  (navigator.keyboard, Chrome/Edge) quand Option sur Mac tape un autre caractère, puis de la position.
- Raccourcis écrits en touches (`touches.js`) : barre d'état, panneau, tutoriel, aide (macro Jinja). Les polices
  de l'appli n'ont pas ← et → : les flèches sont dessinées dans la police système, plus grandes.
- Aide : seulement les raccourcis choisis par Eliott (Cases, Pistes). Les autres touches marchent toujours mais ne
  sont plus listées (flèches, Ctrl+C/V/Z, Ctrl+Espace, Alt+Pg.Préc/Suiv…).
- Retiré : export WAV, bouton « Copier le lien » (la feuille reste dans l'adresse et le localStorage), Alt+E
  (écouter un son seul), Alt+H, recopie vers le bas ; Alt+D recopie vers la droite, Alt+R n'existe plus. Le
  curseur de volume des pistes (tête et panneau) est retiré ; le champ `volume` reste dans les données (80 par
  défaut) et un lien d'avant garde le sien. Le « / » après le nom des groupes est retiré.
- Question ouverte : PITCH.md demande encore un export audio et un lien de partage (→ TODO).

## 2026-12-18 — Bornes de l'interpolation : celles du son (Eliott)

- Décision : une courbe glissée reste bornée au son (de la case d'onde qui le porte) ; elle ne relie jamais deux
  points de sons différents. Choisir d'interpoler ou non se fait déjà ligne par ligne (Alt+M, glissé ou escalier).
- Écarté : des bornes propres à chaque ligne, posées par ses propres cases, sans passer par l'onde.
- Aucun changement de code.

## 2026-12-17 — Raccourcis : une opération = Alt+lettre ; figer, couper, isoler retirés (Claude, demandé par Eliott)

- Fait : plus de blocs figés, plus de boutons M/S ni d'Alt+M/Alt+S « couper, isoler ». Toutes les opérations
  sont Alt+lettre : N piste, P ajouter une ligne, X supprimer (ligne, piste, ou défaire un groupe sur sa tête),
  G grouper, O déplier/replier, C couleur, S splitter, F fusionner, D/R recopier en bas/à droite, M glissé ou
  escalier, E écouter, A sampler, L lien, W WAV, H aide. Alt+↑/↓ change la valeur (et passe d'une onde à l'autre,
  ou pose un son dans une case d'onde vide), Alt+←/→ décale le contenu des colonnes sélectionnées d'une colonne
  (la sélection suit, touche maintenue = une étape d'annulation). Sans Alt : déplacer, sélectionner, écrire.
- Retiré : `/`, `*`, `?`, Maj+Espace, les lettres s t c d b sur l'onde (taper ouvre la saisie, « b » + Entrée
  donne encore du bruit), Ctrl+D/R/G/S/Maj+S/Maj+E/Maj+F/Maj+V, Alt+Maj+G, Alt+Maj+→/←, Alt+Suppr.
- Gardés hors règle : Espace (lecture), Ctrl+Z/Y/C/X/V/A, Ctrl+flèches, Ctrl+Espace, Ctrl+Entrée.
- Données : les champs `muet`, `solo`, `verrous` disparaissent des pistes ; dans un lien ou un localStorage
  d'avant ils sont ignorés à la lecture (partage.valider), sans changer de version (v4).
- Décision : lettres choisies par mot (S splitter, F fusionner, D en bas comme Ctrl+D). Alt+←/→ remplace le
  retour arrière du navigateur sur la feuille, retenu par preventDefault.
- Corrigé au passage : la barre du haut passait sur deux lignes pendant la lecture à 1280 px (« Arrêter » plus
  large que « Lire ») ; le bouton garde la même largeur.
- À suivre : Alt seul comme barre de menus, vérification Mac/Windows → TODO.md

## 2026-12-17 — Alt+N ne crée que l'onde (Claude, demandé par Eliott)

- Fait : une nouvelle piste n'a que sa ligne onde ; note, volume et effets s'ajoutent avec Alt+P. Le Kick de la
  feuille de départ garde une note et un volume (le tutoriel commence par elles). Sans ligne volume, un son joue à
  40. Taper une onde dans une case vide ne crée plus de volume s'il n'y a pas de ligne volume.
- Tutoriel : la snare reçoit son volume par Alt+P, la basse et le lead leur note par Alt+P puis Entrée.
- Corrigé : le menu Alt+P affichait « note (neutre : 48) » au lieu de C3.
- Question ouverte : refonte des raccourcis clavier, proposée à Eliott le 2026-12-17 (voir TODO).

## 2026-12-17 — L'onde seule découpe les sons (Claude, demandé par Eliott)

- Fait : une case d'onde non vide est un son, sur toutes les pistes. La note est un paramètre comme les autres
  (C3 sans valeur, × pour la retirer). L'onde porte le nom de la piste, M, S et le volume. Taper ou coller une
  note là où rien ne joue crée la case d'onde en dessous (onde et volume du son d'avant), comme avant. Allonger un
  son = fusionner ses cases d'onde. Avec un sample, une seule ligne suffit pour placer ses drums.
- Données : format v4. Les liens et sauvegardes d'avant sont convertis au chargement (`ondeDepuisNote`,
  partage.js) : la ligne onde prend les cases de la ligne note, chacune avec l'onde qu'elle jouait, donc la feuille
  sonne pareil. Les blocs figés ne contiennent plus l'onde. Un bloc qui n'avait qu'elle disparaît.
- Tutoriel : 17 étapes. La snare n'a plus de note (on tape b sur son onde), la basse s'allonge en fusionnant l'onde.
- Décision : retour sur l'entrée du 2026-12-16, où la note découpait les sons quand elle existait. Eliott veut
  une seule ligne maîtresse, pour jouer des samples comme une boîte à rythmes.
- Question ouverte (Eliott) : borner l'interpolation par ligne plutôt que par le son. Aujourd'hui une courbe
  s'arrête au bord de chaque son, et glissé ou escalier se choisit par ligne.

## 2026-12-16 — Note facultative et samples (Claude, demandé par Eliott)

- Fait : seule l'onde est obligatoire. La note et le volume se retirent (bouton « Retirer la ligne note » du
  panneau, × pour le volume). Sans note, un son joue en C3 et ce sont les cases d'onde qui découpent les sons :
  l'onde devient la ligne de tête (nom, M, S, volume). Rajouter une note (Alt+P) la remplit de C3 sous chaque son,
  pour que rien ne change à l'écoute.
- Fait : « Sampler » (Ctrl+Maj+S, ou le bouton) fige ce que joue la sélection : S1, S2… Un sample se tape dans
  une case d'onde (S majuscule, puis le numéro). Il se joue comme un enregistrement : tempo d'origine, en C3 tel
  quel, transposé (plus vite, plus court) sinon, coupé net au bout de sa case et au bord de la zone samplée. La
  case montre sa forme (crêtes) puis son nom. 16 samples au plus par feuille.
- Données : `projet.samples = [{ nom, cle, source: { tempo, temps, pas, debut, fin, pistes } }]`, format v3.
  La source est une copie des pistes entendues dans la zone (et des groupes qui les contiennent), tronquée à
  `fin` ; rien ne la relie plus à la feuille, donc modifier la batterie ne change pas S1. Au chargement (et après
  chaque changement), `preparer()` rejoue chaque source dans un OfflineAudioContext depuis la colonne 1, coupe la
  zone, et garde l'AudioBuffer en mémoire par `cle` (`tampons`, audio.js). Un sample ne peut jouer que ceux d'avant
  lui : pas de boucle possible. Un sample pèse environ 1,3 Ko dans le lien.
```
Ctrl+Maj+S → sampler() → projet.samples (lien, localStorage)
                       → preparer() → OfflineAudioContext → tampons[cle]
lecture : case d'onde « S1 » → jouerSon → AudioBufferSource(tampons[cle]), vitesse = 2^((note−C3)/12)
```
- Décision : la ligne qui découpe les sons est la première de la piste : la note si elle existe, sinon l'onde.
  Écarté : l'onde découpe toujours. Une onde fusionnée sur toute la ligne, ou une note allongée (le tutoriel
  le fait), aurait cassé les sons existants.
- Décision : un sample est stocké comme une recette (les pistes de la zone), pas comme de l'audio, pour le lien.
  Rien ne le montre à l'écran. Pour des samples importés d'un fichier, on abandonnera le lien (Eliott).
- Bug corrigé : la réverb et l'écho d'une piste partaient avant son bus, et ignoraient donc couper, isoler et son
  volume. Chaque piste a maintenant deux envois réglés comme son bus.
- À suivre : → TODO.md

## 2026-12-16 — Groupes de groupes (Claude, demandé par Eliott)

- Fait : un groupe peut contenir d'autres groupes, sans limite de profondeur. Alt+G groupe ce qui est sélectionné,
  pistes et groupes mêlés, dans leur parent commun ; dans un groupe, il crée un sous-groupe. Alt+Maj+G défait le
  groupe sous le curseur (ou celui qui contient la piste). Muet et solo suivent l'arbre : un groupe muet coupe
  tout ce qu'il contient, un solo garde audibles ses ancêtres. La colonne des noms s'élargit de 14 px par niveau
  au-delà du premier, pour que les noms restent lisibles.
- Données : toujours `projet.pistes`, à plat ; un groupe garde `membres` = nombre d'entrées qui le suivent,
  sous-groupes compris. Le parent d'une entrée = le groupe précédent le plus proche dont l'étendue la couvre.
  Supprimer une piste décrémente tous ses ancêtres et retire les groupes vidés. Le lien partagé est validé avec
  une pile d'étendues : un groupe doit tenir entier dans son parent (sinon « groupe à cheval »).
- Son : piste → circuit de son groupe → circuit du groupe parent → … → sortie générale (`brancher()` dans
  audio.js, qui rebranche quand le parent change).
- Décision : les fonctions de l'arbre (parent, ancêtres, descendants, audible, arbre) passent dans `groupes.js`,
  parce que `modele.js` dépassait 400 lignes. Limites inchangées : 16 pistes, 16 groupes, 32 entrées.
- Décision : Alt+Maj+G remplace la bascule d'Alt+G (qui défaisait quand le curseur était déjà sur un groupe) :
  avec des groupes imbriqués, « grouper ce groupe » devient une action normale.
- À suivre : → TODO.md (revoir les raccourcis)

## 2026-12-16 — Groupes : tête en haut, arbre dans la colonne des noms (Claude, demandé par Eliott)

- Fait : un groupe déplié montre sa ligne de tête, puis ses pistes, puis ses effets. La colonne des noms dessine
  la hiérarchie en branches de `tree` (├─, │, └─ en traits continus d'une ligne à l'autre) et un groupe porte
  un « / » après son nom, comme un dossier dans `tree -F`. Les paramètres d'une piste sont ses branches.
- Données : un groupe précède maintenant ses pistes dans `projet.pistes` (`membres` = le nombre d'entrées qui le
  suivent) ; le projet passe en `v: 2`. Un lien ou une sauvegarde v1 (groupe après ses pistes, le format de
  quelques heures) est remis dans l'ordre à la lecture. L'ordre d'affichage vient d'une seule fonction,
  `arbre()` (modele.js), utilisée par le dessin et par le curseur.
- Décision : le format est prêt pour des groupes de groupes (le groupe d'une piste est le plus proche qui la
  couvre, l'arbre se dessine à toute profondeur), mais Alt+G et la validation des liens les refusent encore :
  le son (circuit d'un groupe vers celui de son parent) et Alt+G sur une partie d'un groupe sont à faire.
- À suivre : → TODO.md

## 2026-12-16 — Groupes de pistes (Claude, demandé par Eliott)

- Fait : Alt+G groupe les pistes sélectionnées (ou défait le groupe sous le curseur). Le groupe se place sous
  ses pistes : une ligne de tête (nom, M, S, volume, repli) qui montre en petites bandes ce que joue chaque piste,
  puis ses effets (Alt+P : filtre, passe-haut, résonance, panoramique, distorsion, réverb, écho), qui
  s'appliquent au mélange de ses pistes, en plus des effets de chacune. Un trait à sa couleur longe ses pistes.
  Replié, il ne garde que sa ligne de tête. La boucle d'exemple a un groupe « Batterie » (filtre 45 → 100).
- Données : un groupe est une entrée de `projet.pistes` avec `membres: n` (les n pistes juste au-dessus), sans
  note ni onde ; il passe dans le lien et le localStorage. La validation des liens refuse un groupe qui contient
  un groupe, une piste dans deux groupes, ou plus de pistes qu'il n'y en a au-dessus.
- Son : piste → bus de la piste → circuit du groupe (`bus.js` : filtre → passe-haut → distorsion → pan →
  master, envois réverb et écho) → master. Les courbes d'un groupe couvrent toute la boucle (pas bornées à une
  note) ; elles sont planifiées au début de chaque tour, 50 points par seconde. Couper le groupe coupe ses
  pistes ; l'isoler fait entendre ses pistes.
- Décision : effets du groupe sous ses pistes (Eliott), tête du groupe sous ses pistes aussi, comme les lignes
  de synthèse d'un plan Excel. Maj+Espace sur un groupe ne joue rien (il faut aller sur une de ses pistes).
- Question ouverte : le « pattern » façon FL Studio (groupage dans le temps), voir la réponse à Eliott.
- À suivre : → TODO.md

## 2026-12-16 — Ternaire et nombre de colonnes libre (Claude)

- Fait : réglage « Temps » binaire (4 colonnes par temps, double-croches) ou ternaire (3 colonnes par temps,
  croches de triolet) ; les numéros des temps passent en gras en conséquence. Le nombre de colonnes se tape
  librement, de 1 à 512. Données : `projet.temps` (3 ou 4) s'ajoute au projet, donc au lien et au localStorage ;
  un lien d'avant, sans `temps`, s'ouvre en binaire. `pas` est revalidé entre 1 et 512.
- Décision : le ternaire change la durée d'une colonne (60 / tempo / temps), pas les cases : passer de binaire à
  ternaire garde les notes à leurs colonnes. Écarté : un shuffle (décalage d'une colonne sur deux), à revoir si
  le ternaire ne suffit pas. Limite 512 : la feuille est redessinée en entier à chaque modification, environ
  30 ms à 64 colonnes, 200 ms à 512 (mesuré dans Chromium).
- À suivre : → TODO.md

## 2026-12-16 — Teinte par ligne, plus de ligne « + paramètre » (Claude)

- Fait : chaque ligne se teinte seule, là où elle a une valeur. Note et onde : teinte unie sous chaque case
  posée (une onde fusionnée sur 16 colonnes fait un seul rectangle, même entre les notes). Nombres : teinte
  d'autant plus forte que la valeur est haute dans sa plage (la courbe pendant un son, la valeur posée ailleurs),
  rien à la valeur minimale. La ligne « + paramètre » sous une piste dépliée est retirée ; on ajoute un
  paramètre avec Alt+P ou le bouton du panneau. Dessin seulement (`rendu.js`, `tableur.css`), aucune donnée.
- Décision : demandé par Eliott ; ça remplace la règle du pitch « colorées là où le volume interpolé est > 0 »,
  qui teignait toute la hauteur de la piste d'après le volume.
- À suivre : → TODO.md

## 2026-12-16 — Retours d'Eliott sur le premier prototype (Claude)

- Fait : nouveau paramètre « passe-haut » (0 = neutre, 100 ≈ 20 kHz, échelle exponentielle) ; la boucle
  d'exemple a un charleston (bruit, passe-haut 75). Alt+↑/↓ : demi-ton sur la note, 10 sur les nombres (pan
  compris) ; avec Maj, l'octave ou 1. Les cases vides de la sélection restent vides (onde et nombres). Volume par
  défaut 40. Tab, à la fin de la ligne, revient à la première case (aussi en saisie) ; Maj+Tab fait l'inverse.
  Données : aucune nouvelle structure ; `passehaut` est une ligne de plus dans `piste.lignes`, acceptée par la
  validation des liens partagés (elle suit `ORDRE`).
- Décision : fusionner garde la place et la durée de chaque valeur ; un vide prolonge la valeur d'avant (celle
  d'après s'il ouvre la case). Avant, les parties s'étiraient sur toute la case fusionnée : un kick C3|C1
  fusionné avec la case vide voisine voyait sa chute glisser au milieu. Ça remplace « retire les vides » de
  l'entrée précédente. Écarté : garder les vides comme parties vides, parce que la note ne s'allongeait plus.
- Décision : une touche maintenue (événements `repeat`) ne crée qu'une étape d'annulation, et le dessin est
  regroupé une fois par image (requestAnimationFrame). Mesuré : moins de 1 ms par Alt+↑ au lieu de 8 à 12 ms.
- Question ouverte : le passe-haut et le charleston n'ont pas été écoutés (tests sans sortie audio).
- À suivre : → TODO.md

## 2026-12-16 — Premier prototype complet (Claude, pour Eliott)

- Fait : la feuille entière tourne dans le navigateur. Pistes dépliables (note, onde, volume + filtre, résonance,
  panoramique, distorsion, réverb, écho à ajouter), split `/` et fusion `*`, courbes dessinées entre les valeurs,
  cases teintées là où le volume dépasse 0, panneau du son sélectionné, couleurs, volume, couper, isoler, blocs
  figés (Ctrl+Maj+F), copier-coller structuré et en texte tabulé (aller-retour avec Excel), Ctrl+D/R, annuler,
  lecture en boucle, écoute d'un son seul, export WAV, lien de partage, tutoriel en 18 étapes (kick, snare, basse,
  lead), boucle d'exemple, liste des raccourcis (`?`).
- Données : aucune côté serveur. Le projet est un objet JSON (pistes → lignes → cases → parties pondérées), gardé
  dans `localStorage` (`gridaw:projet`, `gridaw:tuto`) et dans l'adresse : `#` + JSON compressé (deflate-raw,
  base64url). Rien ne part vers l'extérieur. Un lien est revalidé entièrement (`partage.js`, `valider`) avant
  d'entrer dans la feuille ; un lien abîmé ouvre la feuille locale avec un message ; ouvrir un lien partagé garde
  l'ancienne feuille dans Ctrl+Z.
- Décision (écarts à STACK.md) : application presque entièrement en JS, traitée comme une « scène » (§10) :
  modules ES dans `app/static/js/tableur/`, ni HTMX ni Alpine pour la feuille, pas de SQLite. Les modules
  s'importent sans empreinte (une seule URL par module, sinon `main.js` était chargé deux fois) ; seule l'entrée
  `demarrage.js` est versionnée, et `/static/…` sans `?v=` est servi en `no-cache` (revalidé à chaque visite).
- Décision : tutoriel dans l'écran (panneau latéral), contrairement à CLAUDE.md, parce que le pitch le demande.
- Décision : police IBM Plex Mono (OFL, vendorisée) pour les cases, Inter pour l'interface. Design : papier
  listing (bandes vertes par piste), encre vert-noir, bleu stylo bille pour le curseur, la sélection et la tête de
  lecture ; la seule couleur vive est celle des pistes, là où le son s'entend.
- Décision provisoire sur les questions ouvertes du pitch (à rediscuter) :
  - paramètres optionnels : filtre (passe-bas, neutre 100), résonance (0), panoramique (0), distorsion (0),
    réverb (0), écho (0) ;
  - courbes : chaque partie donne un point au milieu de sa partie ; en « glissé », raccord en cosinus entre deux
    points ; en « escalier », la valeur tient sur toute sa partie ; avant le premier point et après le dernier,
    la valeur reste plate ; la courbe ne sort jamais du son (la case de la ligne note) ; une ligne sans valeur
    pendant un son prend sa valeur neutre. Ctrl+G bascule une ligne entière ; la note est en escalier par défaut ;
  - blocs figés : ils gardent leurs colonnes quand on allonge la note (ils ne s'étirent pas) ;
  - touches hors Excel : voir le dialogue `?` (Espace, Maj+Espace, `/`, `*`, Alt+↑/↓, Ctrl+G, Ctrl+Maj+F, Alt+N,
    Alt+C/M/S/P, Ctrl+S pour le lien, Ctrl+Maj+E pour l'export) ;
  - nom : « gridaw » (le nom du dépôt), provisoire ; compactage des accords : pas fait.
- Décision : une colonne = une double-croche ; 8, 16 ou 32 colonnes ; tempo 40 à 240. Une note écrite dans une
  case vide reprend l'onde et le volume de la note précédente de la piste (sinon triangle, 80). Fusionner garde
  les valeurs comme parties et retire les vides ; fusionner une seule case la défait. Ctrl+X vide tout de suite
  (pas de déplacement au collage façon Excel). Coller sur une sélection plus large, multiple du bloc, le répète.
  Une nouvelle piste va toujours en bas. Export : deux tours de boucle et 2,5 s de queue, WAV 16 bits stéréo.
- Question ouverte : tout ce qui est marqué provisoire ci-dessus, pour Eliott. Les sons n'ont pas été réglés à
  l'oreille (tests sans sortie audio).
- À suivre : → TODO.md


## 2026-12-15 — Création

- Projet `gridaw` initialisé depuis friponetgalopin/boilerplate v1.6.2, domaine `gridaw.ebgn.fr`.

