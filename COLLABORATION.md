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

