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
- [x] [XS] Mettre en ligne sur https://gridaw.ebgn.fr (dépôt passé public pour recevoir les secrets du VPS)
- [ ] [S] Vérifier les raccourcis Alt+… sur Mac (Option tape des caractères) et sur clavier AZERTY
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
- [ ] [L] Refonte des raccourcis : barre de menus au clavier (Alt seul), ajout d'une ligne en deux touches, onde
  par Alt+↑/↓ (origine : Eliott 2026-12-17, proposition en attente)
- [ ] [S] Bornes d'interpolation par ligne, sans passer par l'onde : à discuter (origine : Eliott 2026-12-17)
- [x] [S] Bug : réverb et écho d'une piste ignoraient couper, isoler et son volume (envois branchés avant le bus)
- [ ] [S] Revoir les raccourcis clavier : Excel groupe avec Alt+Maj+→ (pris ici pour déplier), Alt+G et Alt+Maj+G
  provisoires, S majuscule pour taper un sample dans la ligne onde
- [ ] [S] Retirer un sample et voir la liste des samples (raccourci : 16 au plus par feuille, jamais retirés)
- [ ] [M] Samples venus d'un fichier audio : ils ne tiendront pas dans le lien, il faudra un autre stockage
  (Eliott : le lien est un bonus, on s'en privera alors)
- [ ] [S] Forme d'un sample : l'étaler sur toute sa case, à l'échelle du temps (aujourd'hui 11 barres sur 22 px au milieu)
- [ ] [XS] Nom par défaut « Piste N » : N compte aussi les groupes (Piste 7 pour la 6ᵉ piste de l'exemple)
- [ ] [XS] Maj+Espace sur une piste d'un groupe : l'écouter à travers les effets du groupe (aujourd'hui sans)
- [ ] [M] Redessiner seulement ce qui change (raccourci : feuille entière à chaque modification, 200 ms à 512 colonnes)
- [ ] [XS] Écouter le charleston (bruit + passe-haut 75) au casque et régler la courbe du passe-haut

## Améliorations

- [ ] [S] Ctrl+X façon Excel : cadre clignotant, les cases ne se vident qu'au collage (raccourci : vidées tout de suite)
- [ ] [M] Souris : poignée de recopie, glisser des cases, clic sur un numéro de colonne pour la sélectionner
- [ ] [XS] Renommer une piste au clavier (aujourd'hui : champ du panneau)
- [ ] [S] Mobile : barre d'outils tactile (split, fusion, lecture) ; aujourd'hui l'écran tient mais tout passe par le clavier
- [ ] [XS] Modules JS sans empreinte servis en no-cache (raccourci) : ajouter une empreinte aux imports si le chargement ralentit

## Pistes long terme

- [ ] [L] Compactage : des pistes figées ensemble repliées en une ligne (accords)
- [ ] [M] Blocs figés qui s'étirent avec la note (option à trancher)
- [ ] [L] Formules dans les cases
