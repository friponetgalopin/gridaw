# PITCH — Gridaw (nom provisoire)

## Auteur

Eliott, 16 déc. 2026.

## Projet

Un Excel qui fait de la musique : une webapp pour créer des boucles sympas sans trop de connaissances, avec les
gestes et les raccourcis d'Excel. Un petit outil alternatif qui a du charme, pas un DAW « triple A ».

## Problème

Une musique, ce sont des moments où l'on joue des sons, et un son, ce sont des paramètres. D'une note à l'autre,
presque tout reste identique : on copie, on colle, on change la note. C'est exactement ce qu'un tableur sait faire,
mais les outils de musique ne le permettent pas.

## Pour qui

Des gens à l'aise avec un tableur, sans connaissances en synthèse sonore, sur ordinateur, au clavier. Les
championnes et champions d'Excel doivent s'y retrouver.

## Version minimale

- Une seule feuille, le temps de gauche à droite, des pistes dépliables en une ligne par paramètre : note, onde,
  volume (obligatoires), puis des paramètres optionnels à valeur neutre (filtre, réverb…).
- Des valeurs simples dans les cases (A2, B5, une icône d'onde). Split et merge d'une case, sur un seul paramètre.
- Des courbes automatiques entre les valeurs posées, bornées par la note ; une case vide est un silence. Les cases
  se colorent là où le volume interpolé est supérieur à 0.
- Un panneau latéral avec tous les paramètres du son sélectionné ; des pistes colorées avec curseur de volume,
  couper, isoler ; une note à la fois par piste.
- Tout au clavier, avec les réflexes d'Excel (flèches, Ctrl+flèches, Ctrl+Maj+flèches, Ctrl+C/X/V, Ctrl+D/R…).
- Verrouiller un bloc (plusieurs paramètres sur un même intervalle) ; la note reste libre.
- Un tutoriel jusqu'à la première boucle : kick, snare, basse statique, lead. Un lien de partage, un export audio.

## Fini quand

Une personne qui n'a jamais fait de musique arrive à sa première boucle (kick, snare, basse, lead) avec le
tutoriel, au clavier, et l'exporte en fichier audio.

## Hors scope

Formules dans les cases. Comptes utilisateurs. Encore à trancher : la liste exacte des paramètres optionnels, ce
que deviennent les parties verrouillées quand on allonge une note, les touches exactes hors Excel, la méthode de
calcul des courbes, le nom du projet, le compactage de pistes verrouillées ensemble (accords).
