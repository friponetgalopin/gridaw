// @ts-check
// Les étapes des deux tutoriels. Chaque étape se valide toute seule en regardant la feuille (ok), ou sur un
// événement (lecture, copie) ; nom renomme une piste ou un groupe quand l'étape est passée.

import { estGroupe, fentes, sons } from "./modele.js";

/** Valeurs posées dans une ligne qui touchent la colonne c. */
const valeurs = (projet, ip, param, c) => {
  const ligne = projet.pistes[ip]?.lignes[param];
  return ligne ? fentes(ligne).filter((f) => f.v !== null && f.debut < c + 1 && f.fin > c).map((f) => f.v) : [];
};
const sonEn = (projet, ip, c) => {
  const p = projet.pistes[ip];
  return p ? sons(p).find((s) => s.debut === c) : undefined;
};
const caseEn = (projet, ip, param, c) => {
  const ligne = projet.pistes[ip]?.lignes[param];
  const f = ligne && fentes(ligne).find((x) => x.caseDebut <= c && x.caseFin > c);
  return f ? ligne.cases[f.ci] : null;
};

const aLigne = (projet, ip, param) => projet.pistes[ip]?.params.includes(param) ?? false;
const ecoute = (son, texte) => ({ son, texte, evenement: "lecture" });

const BASE = [
  { son: "Un premier son", texte: "La feuille se joue de gauche à droite, colonne après colonne. La ligne onde de la piste dit quand il y a du son. Le curseur est en colonne 1 : pose un son avec [Alt+↑].",
    ok: (p) => sonEn(p, 0, 0) },
  ecoute("Un premier son", "Écoute-le : [Espace] lance la boucle, [Espace] l'arrête."),
  { son: "Un premier son", texte: "Ce son est un triangle. Appuie sur [Alt+↓] : il devient un sine, plus doux.",
    ok: (p) => valeurs(p, 0, "onde", 0).includes("sin") },
  ecoute("Un premier son", "Écoute la différence avec [Espace]."),
  { son: "Une note", texte: "Le son joue en C3 : la notation anglaise du do de la 3ᵉ octave (do3). Pour changer de note, ajoute une ligne note : [Alt+P], puis [N].",
    ok: (p) => aLigne(p, 0, "note") },
  { son: "Une note", texte: "Le curseur est sur la ligne note. Écris [C1] puis [Entrée] : deux octaves plus bas, un do très grave.",
    ok: (p) => valeurs(p, 0, "note", 0).includes(24) },
  ecoute("Une note", "Écoute avec [Espace] : le même son, bien plus grave."),
  { son: "Un kick", texte: "Un kick, c'est un son qui tombe d'un coup. Splitte la case de note avec [Alt+S] : elle se coupe en deux parties.",
    ok: (p) => caseEn(p, 0, "note", 0)?.p.length >= 2 },
  { son: "Un kick", texte: "Le curseur est sur la première partie. Écris [C3] puis [Entrée] : le son part du do3 et tombe au do1.",
    ok: (p) => {
      const k = caseEn(p, 0, "note", 0);
      return k && k.p.length >= 2 && k.p[0].v !== null && k.p[1].v !== null && k.p[0].v >= k.p[1].v + 12;
    }, nom: [0, "Kick"] },
  ecoute("Un kick", "Écoute avec [Espace] : c'est un kick."),
  { son: "Quatre kicks", texte: "Sélectionne tout le son, onde et note, avec [Ctrl+Espace], puis copie-le avec [Ctrl+C].", evenement: "copie" },
  { son: "Quatre kicks", texte: "Va en colonne 5 ([→] quatre fois) et colle avec [Ctrl+V].",
    ok: (p) => sonEn(p, 0, 4) },
  { son: "Quatre kicks", texte: "Colle encore en colonnes 9 et 13 : un kick par temps.",
    ok: (p) => [8, 12].every((c) => sonEn(p, 0, c)) },
  ecoute("Quatre kicks", "Écoute le rythme avec [Espace]."),
  { son: "Une snare", texte: "Crée une deuxième piste avec [Alt+N].", ok: (p) => p.pistes.length >= 2, nom: [1, "Snare"] },
  { son: "Une snare", texte: "Le curseur est sur son onde. Va en colonne 5 et pose un son avec [Alt+↑].",
    ok: (p) => sonEn(p, 1, 4) },
  { son: "Une snare", texte: "Une snare, c'est du noise : appuie sur [Alt+↓] jusqu'à « noise ».",
    ok: (p) => valeurs(p, 1, "onde", 4).includes("bru") },
  ecoute("Une snare", "Écoute avec [Espace] : un souffle qui s'arrête net."),
  { son: "Une snare", texte: "Ajoute une ligne volume : [Alt+P], puis [V].",
    ok: (p) => aLigne(p, 1, "volume") },
  { son: "Une snare", texte: "Le curseur est sur la ligne volume, en colonne 5. Écris [50] puis [Entrée].",
    ok: (p) => valeurs(p, 1, "volume", 4).includes(50) },
  { son: "Une snare", texte: "Splitte la case de volume avec [Alt+S].",
    ok: (p) => caseEn(p, 1, "volume", 4)?.p.length >= 2 },
  { son: "Une snare", texte: "Va sur la seconde partie avec [→], écris [0] puis [Entrée] : le volume descend en glissant de 50 à 0.",
    ok: (p) => {
      const v = valeurs(p, 1, "volume", 4);
      return v.length >= 2 && v[v.length - 1] < v[0];
    } },
  ecoute("Une snare", "Écoute avec [Espace] : la snare claque puis s'éteint."),
  { son: "Une snare", texte: "Recopie-la en colonne 13 : [Ctrl+Espace] sur son onde, [Ctrl+C], puis [Ctrl+V] en colonne 13.",
    ok: (p) => sonEn(p, 1, 12) },
  { son: "Une basse", texte: "Une troisième piste : [Alt+N].", ok: (p) => p.pistes.length >= 3, nom: [2, "Basse"] },
  { son: "Une basse", texte: "Pose un son en colonne 1 avec [Alt+↑].", ok: (p) => sonEn(p, 2, 0) },
  { son: "Une basse", texte: "Allonge-le : sélectionne les colonnes 1 à 4 ([Maj+→] trois fois) et fusionne-les avec [Alt+F].",
    ok: (p) => (sonEn(p, 2, 0)?.fin ?? 0) >= 2 },
  { son: "Une basse", texte: "Passe en saw, un son plus riche : [Alt+↑] deux fois.",
    ok: (p) => {
      const son = sonEn(p, 2, 0);
      return son && fentes(p.pistes[2].lignes.onde).some((f) => f.v === "sci" && f.debut < son.fin);
    } },
  { son: "Une basse", texte: "Ajoute une ligne note ([Alt+P], [N]) et écris [A1] en colonne 1 : un la très grave.",
    ok: (p) => valeurs(p, 2, "note", 0).includes(33) },
  ecoute("Une basse", "Écoute avec [Espace]."),
  { son: "Une basse", texte: "Ajoute un lowpass, un filtre qui coupe l'aigu : [Alt+P], puis [L].",
    ok: (p) => aLigne(p, 2, "filtre") },
  { son: "Une basse", texte: "Sur la ligne lowpass, écris [15] en colonne 1 et [70] en colonne 4 : le filtre s'ouvre en glissant entre les deux.",
    ok: (p) => {
      const ligne = p.pistes[2]?.lignes.filtre;
      const son = sonEn(p, 2, 0);
      return ligne && son && new Set(fentes(ligne).filter((f) => f.v !== null && f.debut < son.fin).map((f) => f.v)).size >= 2;
    } },
  ecoute("Une basse", "Écoute avec [Espace] : le son s'ouvre."),
  { son: "Une basse", texte: "Recopie la basse en colonne 9 ([Ctrl+Espace] sur l'onde, [Ctrl+C], [Ctrl+V]), puis change sa note en [G1].",
    ok: (p) => sonEn(p, 2, 8) && valeurs(p, 2, "note", 8).includes(31) },
  { son: "Une mélodie", texte: "Dernière piste : [Alt+N], puis une ligne note avec [Alt+P] et [N].",
    ok: (p) => aLigne(p, 3, "note"), nom: [3, "Lead"] },
  { son: "Une mélodie", texte: "Écris quatre notes sur la ligne note, par exemple [E5] [Tab] [Tab] [G5]… [Tab] passe à la colonne suivante ; chaque note crée son son.",
    ok: (p) => (p.pistes[3] ? sons(p.pistes[3]).length >= 4 : false) },
  ecoute("Une mélodie", "Écoute ta mélodie avec [Espace]."),
  { son: "Une mélodie", texte: "Ajoute du delay : [Alt+P], puis [E].", ok: (p) => aLigne(p, 3, "echo") },
  { son: "Une mélodie", texte: "Écris [40] dans la première case de delay, puis duplique-la vers la droite avec [Alt+D], plusieurs fois.",
    ok: (p) => {
      const ligne = p.pistes[3]?.lignes.echo;
      return ligne && fentes(ligne).filter((f) => f.v > 0).length >= 2;
    } },
  ecoute("La boucle", "Lance toute la boucle avec [Espace]."),
];

const pisteNommee = (projet, nom) => projet.pistes.find((x) => x.nom === nom);
const sonDe = (piste, c) => (piste ? sons(piste).find((s) => s.debut === c) : undefined);
const groupe = (projet, nom) => projet.pistes.find((x) => estGroupe(x) && x.nom === nom);
const effet = (g, param) => (g?.lignes[param] ? fentes(g.lignes[param]).filter((f) => f.v !== null).map((f) => f.v) : []);

// Un kick réaliste en deux couches (un corps sine dont la note tombe vite, un clic de noise très court), collées
// par un peu de distortion sur leur groupe, puis samplé et rejoué comme sur une boîte à rythmes.
const AVANCE = [
  { son: "Le corps du kick", texte: "On va construire un kick réaliste en deux couches, puis le sampler. Le corps d'abord : pose un son en colonne 1 ([Alt+↑]) et passe en sine ([Alt+↓]).",
    ok: (p) => valeurs(p, 0, "onde", 0).includes("sin"), nom: [0, "Corps"] },
  { son: "Le corps du kick", texte: "Un kick dure un peu : sélectionne les colonnes 1 et 2 ([Maj+→]) et fusionne-les avec [Alt+F].",
    ok: (p) => (sonEn(p, 0, 0)?.fin ?? 0) >= 2 },
  { son: "Le corps du kick", texte: "Ajoute une ligne note : [Alt+P], puis [N].", ok: (p) => aLigne(p, 0, "note") },
  { son: "Le corps du kick", texte: "Écris [B3] en colonne 1 et [G1] en colonne 2 : la note part cinq fois plus haut que là où elle finit.",
    ok: (p) => valeurs(p, 0, "note", 0).includes(59) && valeurs(p, 0, "note", 1).includes(31) },
  { son: "Le corps du kick", texte: "La note saute d'un coup. Passe la ligne en courbe glissée avec [Alt+M] : elle tombe en glissant, comme la peau d'une grosse caisse.",
    ok: (p) => p.pistes[0]?.lignes.note?.mode === "glisse" },
  ecoute("Le corps du kick", "Écoute avec [Espace] : un boum qui descend."),
  { son: "Le corps du kick", texte: "Ajoute un volume ([Alt+P], puis [V]). Écris [100] en colonne 1 et [0] en colonne 2 : le son s'éteint.",
    ok: (p) => valeurs(p, 0, "volume", 0).includes(100) && valeurs(p, 0, "volume", 1).includes(0) },
  ecoute("Le corps du kick", "Écoute avec [Espace]."),
  { son: "Le clic", texte: "Deuxième couche, le clic de la batte : [Alt+N], un son en colonne 1 ([Alt+↑]), puis noise ([Alt+↓] deux fois).",
    ok: (p) => valeurs(p, 1, "onde", 0).includes("bru"), nom: [1, "Clic"] },
  { son: "Le clic", texte: "Le clic doit être très court. Ajoute un volume ([Alt+P], puis [V]) et écris [80] en colonne 1.",
    ok: (p) => valeurs(p, 1, "volume", 0).includes(80) },
  { son: "Le clic", texte: "Splitte la case de volume ([Alt+S]), va sur la seconde partie ([→]) et écris [0] : le clic s'éteint en un éclair.",
    ok: (p) => {
      const k = caseEn(p, 1, "volume", 0);
      return k?.p.length >= 2 && k.p[0].v === 80 && k.p[k.p.length - 1].v === 0;
    } },
  { son: "Le clic", texte: "Garde seulement l'aigu : un highpass ([Alt+P], puis [H]), et écris [70] en colonne 1.",
    ok: (p) => valeurs(p, 1, "passehaut", 0).includes(70) },
  ecoute("Le clic", "Écoute : le clic donne l'attaque, le corps le poids."),
  { son: "Grouper", texte: "Sélectionne les deux pistes ([Maj+↑] jusqu'à une ligne de Corps) et groupe-les avec [Alt+G].",
    ok: (p) => estGroupe(p.pistes[0]) && p.pistes[0].membres >= 2, nom: [0, "Kick"] },
  { son: "Un effet de groupe", texte: "Un effet ajouté au groupe s'applique à tout ce que jouent ses pistes. Ajoute-lui de la distortion ([Alt+P], puis [D]) et écris [30] : elle colle les deux couches.",
    ok: (p) => effet(groupe(p, "Kick"), "distorsion").some((v) => v > 0) },
  ecoute("Un effet de groupe", "Écoute le kick, plus dense."),
  { son: "Replier", texte: "Replie le groupe avec [Alt+O] : une seule ligne montre ce que jouent ses pistes.",
    ok: (p) => groupe(p, "Kick")?.ouverte === false },
  { son: "Replier", texte: "Déplie-le avec [Alt+O].", ok: (p) => groupe(p, "Kick")?.ouverte === true },
  { son: "Sampler", texte: "Remonte sur la tête du groupe Kick, va en colonne 1 ([Origine]), sélectionne les colonnes 1 et 2 ([Maj+→]) et sample-les avec [Alt+A] : une piste S1 rejoue ton kick.",
    ok: (p) => p.samples.length >= 1 },
  { son: "Sampler", texte: "S1 garde le son, couches et distortion comprises. Supprime les couches : [Alt+X] sur l'onde de Corps, puis sur celle de Clic. Le groupe vide disparaît.",
    ok: (p) => !p.pistes.some(estGroupe) && p.pistes.length === 1 && Boolean(pisteNommee(p, "S1")) },
  { son: "Une boîte à rythmes", texte: "Sur la ligne de S1, sélectionne les colonnes 1 à 4 ([Origine] puis [Maj+→]) et duplique-les avec [Alt+D] trois fois : un kick par temps.",
    ok: (p) => [4, 8, 12].every((c) => sonDe(pisteNommee(p, "S1"), c)) },
  ecoute("Une boîte à rythmes", "Écoute : le même kick, coupé net au bout de ses cases."),
  { son: "Une boîte à rythmes", texte: "Une snare : [Alt+N], un son en colonne 5 ([Alt+↑]), puis noise ([Alt+↑] jusqu'à « noise »).",
    ok: (p) => valeurs(p, 1, "onde", 4).includes("bru"), nom: [1, "Snare"] },
  { son: "Une boîte à rythmes", texte: "Sélectionne les colonnes 5 à 12 ([Maj+→]) et duplique-les ([Alt+D]) : une snare en 5 et en 13.",
    ok: (p) => sonEn(p, 1, 12) },
  { son: "Toutes les drums", texte: "Sélectionne S1 et Snare ([Maj+↑]) et groupe-les avec [Alt+G].",
    ok: (p) => estGroupe(p.pistes[0]) && p.pistes[0].membres >= 2, nom: [0, "Drums"] },
  { son: "Toutes les drums", texte: "Ajoute un lowpass au groupe Drums : [Alt+P], puis [L].", ok: (p) => aLigne(p, 0, "filtre") },
  { son: "Toutes les drums", texte: "Écris [10] en colonne 1 et [100] en colonne 16 : un seul filtre ouvre toutes les drums sur la boucle.",
    ok: (p) => new Set(effet(groupe(p, "Drums"), "filtre")).size >= 2 },
  ecoute("Toutes les drums", "Écoute les drums s'ouvrir avec [Espace]."),
];

/** Les deux parcours : le tutoriel (première boucle) et le tutoriel avancé (groupes, effets de groupe, samples). */
export const PARCOURS = {
  base: { etapes: BASE, fin: "Première boucle terminée", texteFin: "Ta boucle reste dans ce navigateur. Le bouton ? donne la liste des raccourcis." },
  avance: { etapes: AVANCE, fin: "Tutoriel avancé terminé", texteFin: "Tu sais grouper, replier, appliquer un effet à un groupe et sampler. Le kick samplé se pose ailleurs avec [Alt+↑] sur une case d'onde." },
};
