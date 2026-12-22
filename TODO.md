# TODO

Tailles (charge estimée, temps de travail effectif) :
**XS** < 1 h · **S** ≈ une demi-journée · **M** ≈ une journée · **L** 2 à 3 jours · **XL** plus de 3 jours (à découper).

Une ligne par tâche : `- [ ] [S] Verbe + objet — précision (origine : REVIEW 2026-12-11, raccourci, idée…)`.
Cocher quand c'est fait **et** en ligne. Dans chaque rubrique, du plus urgent au moins urgent.

## Bugs

## Prototype en cours (jusqu'au critère « Fini quand » de PITCH.md)

- [x] [S] Remplir PITCH.md et initialiser le projet (STACK.md §17)
- [x] [S] Plan de design (couleurs, polices, mise en page) et écran de référence
- [x] [XL] Feuille, courbes, son, clavier, panneau, blocs figés, partage, export, tutoriel
- [ ] [S] Écouter et régler les sons au casque : kick, snare, gain général, réverb, écho (jamais écoutés)
- [ ] [S] Faire passer le tutoriel à une personne qui n'a jamais fait de musique (critère « Fini quand »)
- [ ] [XS] Mettre à jour PITCH.md : export audio, lien de partage, couper/isoler, verrous et curseur de volume
  retirés (Eliott 2026-12-17/18) ; le « Fini quand » parle encore d'exporter
- [x] [XS] Mettre en ligne sur https://gridaw.ebgn.fr (dépôt passé public pour recevoir les secrets du VPS)
- [ ] [S] Vérifier les raccourcis Alt+… sur Mac (Option), AZERTY, et Firefox/Windows (Alt+F, Alt+E, Alt+D y
  ouvrent des menus du navigateur si la page ne les retient pas)
- [x] [S] Ajouter un passe-haut, pour faire un charleston (origine : retour Eliott 2026-12-16)
- [x] [XS] Alt+↑/↓ par 10 sur les valeurs 0-100, Maj pour 1 ; touche maintenue sans ralentir (origine : idem)
- [x] [XS] Volume par défaut 40 au lieu de 80 (origine : idem)
- [x] [S] Fusion après split : les parties gardent leur place (origine : idem)
- [x] [XS] Alt+↑/↓ sur une sélection : les cases vides restent vides (origine : idem)
- [x] [XS] Tab sur la dernière case revient à la première (origine : idem)
- [x] [S] Teinte par ligne d'après sa propre valeur ; retirer la ligne « + paramètre » (origine : retour Eliott 2026-12-16)
- [x] [S] Ternaire (3 colonnes par temps) et nombre de colonnes libre (origine : retour Eliott 2026-12-16)
- [x] [L] Groupes de pistes avec leurs effets, Alt+G (origine : Eliott 2026-12-16)
- [x] [S] Groupe déplié : tête, pistes puis effets ; hiérarchie dessinée comme `tree -F` (origine : Eliott 2026-12-16)
- [x] [M] Groupes de groupes : circuit du groupe vers celui de son parent, Alt+G dans un groupe, validation des liens
- [x] [L] Note facultative (C3 par défaut, l'onde découpe les sons sans elle) et samples d'une zone (origine : Eliott 2026-12-16)
- [x] [M] L'onde seule découpe les sons, la note est un paramètre ; liens d'avant convertis (origine : Eliott 2026-12-17)
- [x] [XS] Alt+N ne crée que la ligne onde (origine : Eliott 2026-12-17)
- [x] [M] Raccourcis : toute opération est Alt+lettre, Alt+←/→ décale la sélection, onde par Alt+↑/↓ ; figer,
  couper et isoler retirés (origine : Eliott 2026-12-17)
- [x] [M] Tutoriel depuis une piste vide, 40 petites étapes avec écoutes ; sampler pose le sample sur une nouvelle
  piste ; touches dessinées ; export, lien, écoute seule, recopie en bas et curseur de volume retirés (Eliott 2026-12-18)
- [ ] [XS] Sampler une zone : les pistes d'origine jouent toujours, le son est doublé jusqu'à ce qu'on les vide
- [x] [L] Tutoriel avancé (kick en couches, groupe, effet de groupe, sample), jeu de touches zqsd, menu Alt+P par
  lettre, Alt+D duplique comme Ctrl+B, noms anglais des ondes et effets (Eliott 2026-12-18)
- [x] [S] Volume 50 par défaut ; un sample à 50 sort au même volume que la sélection samplée (Eliott 2026-12-18)
- [x] [M] Plusieurs valeurs par case qui glissent, split = saut, plus de glissé/escalier ; menu Alt+P groupé ;
  aire sous la courbe à la place du dégradé (Eliott 2026-12-18)
- [x] [XS] Ctrl+flèches : la case atteinte s'affiche en entier ; Alt+… marchent après un clic sur un bouton (Eliott 2026-12-18)
- [x] [M] Boucle d'exemple d'Eliott, DM Mono, contours de cases, sample sans nom, tutoriel rapide sans écoutes (Eliott 2026-12-18)
- [x] [L] Tutoriel avancé tiré de la boucle d'exemple (51 étapes, remplace l'ancien)
- [x] [M] Accueil à la première visite, barre en icônes avec menu ⋮, subdivisions 1 à 16, raccourcis courts
- [x] [XS] Alt+→ sur une case fusionnée : le curseur reste sur la case déplacée
- [ ] [S] Régler tempo, colonnes et subdivisions en glissant la souris (comme FL Studio) ; aujourd'hui : saisie, ↑/↓
- [x] [M] Effets unison, vibrato, sidechain, bitcrush ; distorsion ×3,4
- [x] [S] Zoom horizontal de la timeline (Ctrl+molette, curseur en bas) ; subdivisions effacées quand c'est serré
- [x] [S] Bitcrush et sidechain bien plus forts à 100 ; exemple et tutoriel : bitcrush 50 sur Drums, unison 40 et delay 100 sur Arp
- [x] [L] Vidéo (bouton clap) : une fenêtre façon macOS par piste, ouverte à sa première note, avec son oscilloscope ; format et fond au choix
- [x] [L] Samples figés (WAV gardé dans le navigateur), import de sons (MP3, WAV…), fichier .gdw (Ctrl+S, Ctrl+O)
- [x] [XS] Bug : sampler toute la boucle perdait la dernière case de la copie (lien refusé au rechargement)
- [ ] [S] Sons et images gardés dans le navigateur jamais effacés (un sample annulé ou supprimé y reste) : les nettoyer
- [ ] [S] Les samples de la boucle d'exemple sont figés au premier calcul : une retouche du moteur ne s'y entend pas chez qui l'a déjà ouverte
- [ ] [XS] Glisser un fichier (son ou .gdw) sur la feuille pour l'ouvrir, si on le demande
- [ ] [S] Samples calculés en MP3 plutôt qu'en WAV (×10 plus léger dans le .gdw) : demande un encodeur MP3 (lamejs, ~150 Ko)
- [x] [L] Vidéos importées : leur son est un sample, leur image joue dans la fenêtre Vidéo (note = vitesse, start = où)
- [ ] [XS] Vidéo importée : rien ne la distingue d'un son dans la feuille ; une marque sur la case si on s'y perd
- [ ] [S] Vidéo importée : extraction lente pour une longue vidéo (un tiers de sa durée) ; annuler l'import en cours
- [ ] [XS] Vidéo importée : navigateur sans requestVideoFrameCallback (Firefox avant 132) → refusée comme illisible
- [x] [M] Vidéo : l'exporter (MP4 ou WEBM, 1080p, deux tours de boucle) ; vidéos importées à 24 images/s
- [ ] [M] Export vidéo hors temps réel (WebCodecs, image par image) si un ordinateur lent perd des images ou pour exporter onglet masqué
- [ ] [XS] Export vidéo : nombre de tours au choix, si on le demande
- [x] [S] Vidéo : fenêtre refermée à la fin de la dernière note ; réglages avancés (résolution, échelle, placement, marge, arrondi, cadre macOS)
- [ ] [S] Vidéos importées nettes en plein écran : images de 1280 px au lieu de 640 (×4 en poids), pas pour l'instant (Eliott 2026-12-21)
- [x] [S] Vidéo : réglages en panneau latéral par sections ; « Seulement les pistes vidéo »
- [x] [XS] Vidéo : fenêtre fermée pendant un silence plus long que le réglage, rouverte (devant) à la note suivante
- [ ] [XS] Vidéo : une fenêtre rouverte pourrait reprendre une place au hasard, si on le demande
- [ ] [XS] Vidéo : une piste coupée ouvre quand même sa fenêtre (trait plat) ; la cacher si ça gêne
- [ ] [XS] Vidéo : positions tirées à l'ouverture ; les garder dans le projet si on veut retrouver une composition
- [ ] [S] Réécouter la boucle d'exemple avec le nouveau bitcrush sur Drums (50) et le delay de l'arpège à 100
- [ ] [M] Bitcrush : tenue réglable (aujourd'hui 16 échantillons fixes, seul le dosage sec/broyé suit la valeur)
- [ ] [XS] Zoom : le garder dans le projet (lien) plutôt que par appareil, si on le demande
- [ ] [S] Réécouter la boucle d'exemple avec la nouvelle distorsion (kick, basse, arpège, hat) et baisser si ça sature trop
- [ ] [XS] Pan : l'aire part du bas ; la faire partir du milieu (0) si ça se lit mal
- [ ] [S] Pente plus rapide au début (exponentielle) si les kicks demandent encore trop de valeurs
- [ ] [S] Jeu zqsd : sur QWERTY les lettres sont éparpillées ; proposer un jeu « wasd » si quelqu'un le demande
- [ ] [XS] Jeu zqsd : un tutoriel écrit pour lui (aujourd'hui le texte classique, touches traduites, « Entrée puis écris »)
- [ ] [S] Alt seul affiche la liste des opérations, comme une barre de menus (idée d'Eliott 2026-12-17 ; Alt+H en
  attendant)
- [x] [S] Bug : réverb et écho d'une piste ignoraient couper, isoler et son volume (envois branchés avant le bus)
- [ ] [S] Retirer un sample et voir la liste des samples (raccourci : 16 au plus par feuille, jamais retirés)
- [ ] [M] Samples venus d'un fichier audio : ils ne tiendront pas dans le lien, il faudra un autre stockage
  (Eliott : le lien est un bonus, on s'en privera alors)
- [x] [S] Forme d'un sample étirée sur toute sa case : ce qu'elle joue vraiment (start et note compris)
- [x] [M] Ligne start : où lire un sample, en colonnes du sample, décimales permises ; une partie posée = un saut
- [x] [S] ~~Le sample entier dans le panneau~~ (Eliott 2026-12-20 : pas besoin)
- [ ] [S] « Découper en tranches » : ligne start ajoutée et découpée colonne par colonne avec 1, 2, 3… (étape 4)
- [ ] [XS] Écouter seulement le son sous le curseur (Maj+Espace ?) (étape 5)
- [ ] [XS] Ligne start : son aire est presque vide (plage 1 à 512) ; la borner à la longueur du sample
- [ ] [XS] Nom par défaut « Piste N » : N compte aussi les groupes (Piste 7 pour la 6ᵉ piste de l'exemple)
- [ ] [M] Redessiner seulement ce qui change (raccourci : feuille entière à chaque modification, 200 ms à 512 colonnes)
- [ ] [XS] Écouter le charleston (bruit + passe-haut 75) au casque et régler la courbe du passe-haut

## Améliorations

- [ ] [S] Ctrl+X façon Excel : cadre clignotant, les cases ne se vident qu'au collage (raccourci : vidées tout de suite)
- [ ] [M] Souris : poignée de recopie, glisser des cases, clic sur un numéro de colonne pour la sélectionner
- [ ] [XS] Renommer une piste au clavier (aujourd'hui : champ du panneau)
- [ ] [S] Mobile : barre d'outils tactile (split, fusion, lecture) ; aujourd'hui l'écran tient mais tout passe par le clavier
- [ ] [XS] Modules JS sans empreinte servis en no-cache (raccourci) : ajouter une empreinte aux imports si le chargement ralentit

- [ ] [L] Onglets : plusieurs feuilles gridaw ouvertes dans un seul gridaw (idée d'Eliott 2026-12-20). But : faire sa
  batterie dans un onglet, la resampler pour la modifier, et tout orchestrer dans un onglet « playlist ».
  - chaque onglet est une feuille indépendante, comme un .gdw : son tempo, ses colonnes, son historique Ctrl+Z,
    sa sauvegarde locale (une clé par onglet, plus une seule `gridaw:projet`) ; une barre d'onglets au-dessus de
    la feuille, Ctrl+Tab pour passer de l'un à l'autre, Ctrl+S enregistre l'onglet ouvert ;
  - un seul lecteur : Espace joue l'onglet ouvert ;
  - le geste qui fait l'intérêt : « Envoyer comme sample dans… » (un onglet choisi). Toute la boucle de l'onglet est
    calculée et posée comme sample dans l'autre. Le sample garde l'onglet d'origine : renvoyer le même onglet
    remplace le son (même clé, mêmes cases) au lieu d'en créer un nouveau, donc retoucher la batterie puis la
    renvoyer met la playlist à jour ;
  - la playlist n'a pas besoin d'un mode à part : une subdivision à 1 (une colonne par temps) et le zoom horizontal
    suffisent ;
  - ça règle aussi un défaut d'aujourd'hui : deux onglets Chrome de gridaw écrivent la même sauvegarde locale, le
    dernier qui modifie écrase l'autre au rechargement.

## Pistes long terme

- [ ] [L] Formules dans les cases
