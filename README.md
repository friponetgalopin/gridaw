# Gridaw

Un tableur qui fait de la musique : une piste par son, une ligne par paramètre, tout au clavier.

`https://gridaw.ebgn.fr` · FastAPI sert une page ; tout le reste est du JS natif (modules ES, Web Audio) dans
`app/static/js/tableur/`, sans build. Le projet vit dans l'adresse (`#…`) et le localStorage : pas de base.

## Lancer en local

Il faut seulement [uv](https://docs.astral.sh/uv/), qui installe aussi Python :

```
curl -LsSf https://astral.sh/uv/install.sh | sh    # macOS, Linux
# Windows : powershell -c "irm https://astral.sh/uv/install.ps1 | iex"

uv sync       # dépendances dans .venv
uv run dev    # http://localhost:8000, rechargement auto
```

La base SQLite est dans `data/`, créé au premier lancement : le supprimer repart de zéro.

| Commande | Effet |
|---|---|
| `uv run check` | lint + tests, exactement ce que lance la CI ; un `git push` est refusé s'il échoue |
| `uv run shot` | captures 390×844 et 1280×800 dans `shots/` (la première fois : `uv run playwright install chromium`) |
| `uv run vendor` | télécharge et vérifie les libs JS listées dans `vendor.toml` |
| `git push` sur `main` | vérifie puis met en ligne (STACK.md §13) |

## Prendre en main

Lire dans cet ordre :

| Fichier | Rôle |
|---|---|
| [PITCH.md](PITCH.md) | la fiche projet : quoi, pour qui, fini quand, hors scope |
| [COLLABORATION.md](COLLABORATION.md) | le journal : ce qui a été fait et décidé, et pourquoi |
| [TODO.md](TODO.md) | ce qu'il reste à faire, avec une taille XS à XL |
| [REVIEW.md](REVIEW.md) | les retours de la semaine de revue |
| [STACK.md](STACK.md) | la stack technique complète ; §3 (arborescence) et §4 (commandes) pour s'y retrouver |
| [CLAUDE.md](CLAUDE.md) | les consignes de Claude |

Le code de la feuille, `app/static/js/tableur/` :

| Module | Rôle |
|---|---|
| `modele.js` | pistes, lignes, cases, parties ; découper, fusionner, splitter (sans DOM) |
| `courbes.js` | les courbes entre les valeurs posées, bornées à chaque son |
| `audio.js` | synthèse Web Audio, lecture en boucle |
| `samples.js` | sampler une zone : la figer, la poser sur une nouvelle piste, recalculer son audio au chargement |
| `groupes.js` | l'arbre des groupes : parent, ancêtres, descendants, lignes affichées |
| `bus.js` | circuit d'un groupe : ses effets appliqués au mélange de ses pistes |
| `selection.js` `edition.js` `presse.js` `pistes.js` | curseur, actions sur les cases, copier-coller, pistes |
| `rendu.js` `panneau.js` | dessin de la feuille (DOM + canvas) et du panneau |
| `main.js` `clavier.js` `saisie.js` `commandes.js` | état et historique, touches, saisie dans une case, boutons |
| `touches.js` | jeu de touches choisi (classique, zqsd) ; raccourcis écrits dans un texte, dessinés en touches |
| `partage.js` `tuto.js` `etapes.js` `exemple.js` | feuille dans l'adresse et le navigateur, validée ; tutoriels et leurs étapes ; boucle d'exemple (un lien de partage) |

Côté serveur : `app/main.py` (en-têtes, santé), `app/routes/public.py` (la page), `app/templates/feuille.html`.
