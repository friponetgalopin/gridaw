// @ts-check
// Les étapes des deux tutoriels. Chaque étape se valide toute seule en regardant la feuille (ok), ou sur un
// événement (lecture, copie) ; nom renomme une piste ou un groupe quand l'étape est passée.

import { PARAMS, estGroupe, fenteA, fentes, sons } from "./modele.js";

/** Valeurs posées dans une ligne qui touchent la colonne c (celles d'une pente comprises). */
const valeurs = (projet, ip, param, c) => {
  const ligne = projet.pistes[ip]?.lignes[param];
  return ligne ? fentes(ligne).filter((f) => f.v !== null && f.debut < c + 1 && f.fin > c).flatMap((f) => [f.v].flat()) : [];
};
/** La pente de la première partie de la case en colonne c, si elle glisse de haut en bas : [début, …, fin]. */
const descente = (projet, ip, param, c) => {
  const v = caseEn(projet, ip, param, c)?.p[0].v;
  return Array.isArray(v) && v[0] > v[v.length - 1] ? v : null;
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
  { son: "Un premier son", texte: "La feuille se joue de gauche à droite, colonne après colonne. La ligne onde de la piste dit quand il y a du son. Le curseur est en colonne 1 : pose un son avec [Alt+↑], puis lance la boucle avec [Espace] et laisse-la tourner pendant que tu avances.",
    ok: (p) => sonEn(p, 0, 0) },
  { son: "Un premier son", texte: "Ce son est un triangle. Appuie sur [Alt+↓] : il devient un sine, plus doux.",
    ok: (p) => valeurs(p, 0, "onde", 0).includes("sin") },
  { son: "Une note", texte: "Le son joue en C3 : la notation anglaise du do de la 3ᵉ octave (do3). Pour changer de note, ajoute une ligne note : [Alt+P], puis [N].",
    ok: (p) => aLigne(p, 0, "note") },
  { son: "Une note", texte: "Le curseur est sur la ligne note. Écris [C1] puis [Entrée] : deux octaves plus bas, un do très grave.",
    ok: (p) => valeurs(p, 0, "note", 0).includes(24) },
  { son: "Un kick", texte: "Un kick, c'est un son qui tombe d'un coup. Sur la case de note, écris [C3 C1] puis [Entrée] : avec deux valeurs, la note glisse de la première, au début de la case, à la seconde, à la fin.",
    ok: (p) => (descente(p, 0, "note", 0)?.[0] ?? 0) >= 48, nom: [0, "Kick"] },
  { son: "Quatre kicks", texte: "Sélectionne tout le son, onde et note, avec [Ctrl+Espace], puis copie-le avec [Ctrl+C].", evenement: "copie" },
  { son: "Quatre kicks", texte: "Va en colonne 5 ([→] quatre fois) et colle avec [Ctrl+V].",
    ok: (p) => sonEn(p, 0, 4) },
  { son: "Quatre kicks", texte: "Colle encore en colonnes 9 et 13 : un kick par temps.",
    ok: (p) => [8, 12].every((c) => sonEn(p, 0, c)) },
  { son: "Une snare", texte: "Crée une deuxième piste avec [Alt+N].", ok: (p) => p.pistes.length >= 2, nom: [1, "Snare"] },
  { son: "Une snare", texte: "Le curseur est sur son onde. Va en colonne 5 et pose un son avec [Alt+↑].",
    ok: (p) => sonEn(p, 1, 4) },
  { son: "Une snare", texte: "Une snare, c'est du noise : appuie sur [Alt+↓] jusqu'à « noise ».",
    ok: (p) => valeurs(p, 1, "onde", 4).includes("bru") },
  { son: "Une snare", texte: "Ajoute une ligne volume : [Alt+P], puis [V].",
    ok: (p) => aLigne(p, 1, "volume") },
  { son: "Une snare", texte: "Le curseur est sur la ligne volume, en colonne 5. Écris [50 0] puis [Entrée] : le volume descend en glissant de 50 à 0.",
    ok: (p) => descente(p, 1, "volume", 4) !== null },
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
  { son: "Une basse", texte: "Ajoute un lowpass, un filtre qui coupe l'aigu : [Alt+P], puis [L].",
    ok: (p) => aLigne(p, 2, "filtre") },
  { son: "Une basse", texte: "Sur la ligne lowpass, fusionne les colonnes 1 à 4 ([Maj+→] trois fois, puis [Alt+F]) et écris [15 70] : le filtre s'ouvre en glissant tout le long du son.",
    ok: (p) => {
      const k = caseEn(p, 2, "filtre", 0);
      return k && k.l >= 2 && Array.isArray(k.p[0].v) && k.p[0].v[0] < k.p[0].v[k.p[0].v.length - 1];
    } },
  { son: "Une basse", texte: "Recopie la basse en colonne 9 ([Ctrl+Espace] sur l'onde, [Ctrl+C], [Ctrl+V]), puis change sa note en [G1].",
    ok: (p) => sonEn(p, 2, 8) && valeurs(p, 2, "note", 8).includes(31) },
  { son: "Une mélodie", texte: "Dernière piste : [Alt+N], puis une ligne note avec [Alt+P] et [N].",
    ok: (p) => aLigne(p, 3, "note"), nom: [3, "Lead"] },
  { son: "Une mélodie", texte: "Écris quatre notes sur la ligne note, par exemple [E5] [Tab] [Tab] [G5]… [Tab] passe à la colonne suivante ; chaque note crée son son.",
    ok: (p) => (p.pistes[3] ? sons(p.pistes[3]).length >= 4 : false) },
  { son: "Une mélodie", texte: "Ajoute du delay : [Alt+P], puis [E].", ok: (p) => aLigne(p, 3, "echo") },
  { son: "Une mélodie", texte: "Écris [40] dans la première case de delay, puis duplique-la vers la droite avec [Alt+D], plusieurs fois.",
    ok: (p) => {
      const ligne = p.pistes[3]?.lignes.echo;
      return ligne && fentes(ligne).filter((f) => f.v > 0).length >= 2;
    } },
];

const pn = (projet, nom) => projet.pistes.find((x) => x.nom === nom);
const derniere = (projet) => projet.pistes[projet.pistes.length - 1];
const groupe = (projet, nom) => projet.pistes.find((x) => estGroupe(x) && x.nom === nom);
/** La valeur posée sur la colonne c (une liste si elle glisse), ou null. */
const v = (piste, param, c) => (piste?.lignes[param] ? fenteA(piste.lignes[param], c + 0.5).v : null);
const tombe = (x, n = 2) => Array.isArray(x) && x.length >= n && x[0] > x[x.length - 1];
const debuts = (piste) => (piste ? sons(piste).map((x) => x.debut) : []);
const commence = (piste, ...cs) => cs.every((c) => debuts(piste).includes(c));
/** Une ligne posée quelque part avec autre chose que sa valeur neutre. */
const pose = (piste, param) =>
  Boolean(piste?.lignes[param]) && fentes(piste.lignes[param]).some((f) => f.v !== null && f.v !== PARAMS[param].defaut);
const effets = (piste, ...params) => params.every((x) => pose(piste, x));
const notes = (piste, debut, suite) => suite.every((n, i) => v(piste, "note", debut + i) === n);
const [E4, D4, C4, B3, A3, G3] = [64, 62, 60, 59, 57, 55];

// La boucle d'exemple refaite piste par piste : une batterie samplée (kick et snare en couches, rim, hat), son
// groupe, une basse qui ouvre son filtre à chaque colonne, un arpège dans un seul long son.
const AVANCE = [
  { son: "Préparer", texte: "On va refaire la boucle d'exemple, piste par piste. En haut à gauche, mets le tempo (le métronome) à [110] et les colonnes (juste à droite) à [32], chacun suivi de [Entrée].",
    ok: (p) => p.tempo === 110 && p.pas === 32 },
  // le kick
  { son: "Le kick", texte: "Le kick, en deux couches. Le corps : écris [sine] en colonne 1, puis allonge le son sur deux colonnes ([Maj+→], [Alt+F]).",
    ok: (p) => v(p.pistes[0], "onde", 0) === "sin" && (sonEn(p, 0, 0)?.fin ?? 0) >= 2, nom: [0, "Corps"] },
  { son: "Le kick", texte: "Ajoute une note ([Alt+P], [N]) et écris [B3 C2 G1] en colonne 1 : la note tombe vite, puis tient en G1.",
    ok: (p) => tombe(v(pn(p, "Corps"), "note", 0), 3) },
  { son: "Le kick", texte: "Ajoute un volume ([Alt+P], [V]), fusionne ses colonnes 1 et 2 ([Maj+→], [Alt+F]) et écris [100 0] : le son s'éteint sur toute sa durée.",
    ok: (p) => (caseEn(p, 0, "volume", 0)?.l ?? 0) >= 2 && tombe(v(pn(p, "Corps"), "volume", 0)) },
  { son: "Le kick", texte: "Le clic, l'attaque de la batte : [Alt+N], puis écris [noise] en colonne 1 ([Origine]).",
    ok: (p) => p.pistes.length >= 2 && v(derniere(p), "onde", 0) === "bru", nom: [1, "Clic"] },
  { son: "Le kick", texte: "Un volume qui s'éteint dès le premier tiers de la case : [Alt+P], [V], puis [40 0 0] en colonne 1.",
    ok: (p) => tombe(v(pn(p, "Clic"), "volume", 0), 3) },
  { son: "Le kick", texte: "Garde seulement l'aigu : un highpass ([Alt+P], [H]) à [85] en colonne 1.",
    ok: (p) => pose(pn(p, "Clic"), "passehaut") },
  { son: "Le kick", texte: "Groupe les deux couches : sélectionne-les ([Maj+↑] jusqu'à une ligne de Corps) et [Alt+G].",
    ok: (p) => estGroupe(p.pistes[0]) && p.pistes[0].membres >= 2, nom: [0, "Kick"] },
  { son: "Le kick", texte: "Sur le groupe, un lowpass à [70] ([Alt+P], [L]) et de la distortion à [30] ([Alt+P], [D]) : les deux couches n'en font plus qu'une.",
    ok: (p) => effets(groupe(p, "Kick"), "filtre", "distorsion") },
  { son: "Le kick", texte: "Sample-le : sur la tête du groupe, en colonne 1 ([Origine]), sélectionne deux colonnes ([Maj+→]) et [Alt+A]. Une piste S1 rejoue le kick.",
    ok: (p) => p.samples.length >= 1 },
  { son: "Le kick", texte: "Supprime les couches : [Alt+X] sur l'onde de Corps, puis sur celle de Clic. S1 garde le son ; le groupe vide disparaît.",
    ok: (p) => p.pistes.length === 1 && !estGroupe(p.pistes[0]), nom: [0, "Kick"] },
  { son: "Le kick", texte: "Il revient en colonnes 4 et 11 : copie-le ([Ctrl+Espace], [Ctrl+C]) et colle-le là ([Ctrl+V]).",
    ok: (p) => commence(pn(p, "Kick"), 3, 10) },
  { son: "Le kick", texte: "Même rythme dans la seconde moitié : sélectionne les colonnes 1 à 16 ([Origine], puis [Maj+→]) et duplique-les ([Alt+D]).",
    ok: (p) => commence(pn(p, "Kick"), 16, 19, 26) },
  // la snare et le rim
  { son: "La snare", texte: "La snare, en deux couches aussi. Le timbre : [Alt+N], puis écris [noise] en colonne 5.",
    ok: (p) => p.pistes.length >= 2 && v(derniere(p), "onde", 4) === "bru", nom: [1, "Timbre"] },
  { son: "La snare", texte: "En colonne 5, un volume [60 50 10] ([Alt+P], [V]) et un highpass à [40] ([Alt+P], [H]).",
    ok: (p) => tombe(v(pn(p, "Timbre"), "volume", 4)) && pose(pn(p, "Timbre"), "passehaut") },
  { son: "La snare", texte: "Le corps : [Alt+N], puis écris [sine] en colonne 5.",
    ok: (p) => p.pistes.length >= 3 && v(derniere(p), "onde", 4) === "sin", nom: [2, "Corps"] },
  { son: "La snare", texte: "En colonne 5, une note [C3 C2 C1] ([Alt+P], [N]) et un volume [60 0] ([Alt+P], [V]).",
    ok: (p) => tombe(v(pn(p, "Corps"), "note", 4)) && tombe(v(pn(p, "Corps"), "volume", 4)) },
  { son: "La snare", texte: "Groupe Timbre et Corps ([Maj+↑], [Alt+G]).",
    ok: (p) => estGroupe(p.pistes[1]) && p.pistes[1].membres >= 2, nom: [1, "Snare"] },
  { son: "La snare", texte: "Sur le groupe, un lowpass à [70] et une reverb à [10].",
    ok: (p) => effets(groupe(p, "Snare"), "filtre", "reverb") },
  { son: "La snare", texte: "Sample-la : sur la tête du groupe, en colonne 5, [Alt+A]. Elle devient S2.",
    ok: (p) => p.samples.length >= 2 },
  { son: "Le rim", texte: "Le rim, c'est la même snare, plus douce et plus sourde. Change le volume de Timbre en [40 0 0], celui de Corps en [20 0], et le lowpass du groupe en [40].",
    ok: (p) => {
      const g = groupe(p, "Snare");
      return [v(pn(p, "Timbre"), "volume", 4)?.[0], v(pn(p, "Corps"), "volume", 4)?.[0], v(g, "filtre", 4)].join() === "40,20,40";
    } },
  { son: "Le rim", texte: "Sample-la encore, toujours en colonne 5 sur la tête du groupe ([Alt+A]) : S3.",
    ok: (p) => p.samples.length >= 3 },
  { son: "Le rim", texte: "Supprime les couches : [Alt+X] sur l'onde de Timbre, puis sur celle de Corps.",
    ok: (p) => !p.pistes.some(estGroupe) && p.pistes.length === 3, nom: [1, "Snare"] },
  { son: "La snare", texte: "Une snare tous les deux temps : sur la ligne de Snare, sélectionne les colonnes 5 à 12 et duplique-les trois fois ([Alt+D]).",
    ok: (p) => commence(pn(p, "Snare"), 12, 20, 28), nom: [2, "Rim"] },
  { son: "La snare", texte: "Du grain sur la snare seule : sur sa ligne, une distortion à [30] ([Alt+P], [D]).",
    ok: (p) => pose(pn(p, "Snare"), "distorsion") },
  { son: "Le rim", texte: "Le rim joue en colonnes 8 et 10 : sur sa ligne, décale-le de trois colonnes ([Alt+→] trois fois), puis copie-le en colonne 10.",
    ok: (p) => commence(pn(p, "Rim"), 7, 9) && !commence(pn(p, "Rim"), 4) },
  { son: "Le rim", texte: "Duplique ses colonnes 1 à 16 ([Alt+D]).", ok: (p) => commence(pn(p, "Rim"), 23, 25) },
  // le hat
  { son: "Le hat", texte: "Le hat : [Alt+N], puis écris [noise] en colonne 1.",
    ok: (p) => p.pistes.length >= 4 && v(derniere(p), "onde", 0) === "bru", nom: [3, "Souffle"] },
  { son: "Le hat", texte: "En colonne 1, un volume [40 0 0] et un highpass à [80].",
    ok: (p) => tombe(v(pn(p, "Souffle"), "volume", 0)) && pose(pn(p, "Souffle"), "passehaut") },
  { son: "Le hat", texte: "De la distortion qui tombe encore plus vite : [100 0 0 0] ([Alt+P], [D]). Elle ne salit que l'attaque.",
    ok: (p) => tombe(v(pn(p, "Souffle"), "distorsion", 0), 3) },
  { son: "Le hat", texte: "Sample-le en colonne 1 ([Alt+A]) : S4. Puis supprime Souffle ([Alt+X] sur son onde).",
    ok: (p) => p.samples.length >= 4 && !pn(p, "Souffle") && p.pistes.length === 4, nom: [3, "Hat"] },
  { son: "Le hat", texte: "Un hat sur chaque colonne : sur sa ligne, copie la case ([Ctrl+C]), sélectionne toute la ligne ([Origine], [Maj+Fin]) et colle ([Ctrl+V]).",
    ok: (p) => debuts(pn(p, "Hat")).length === 32 },
  { son: "Le hat", texte: "Le groove : ajoute un volume, puis écris [50] [25] [30] [25] dans les colonnes 1 à 4 et [50] [15] [30] [15] dans les colonnes 5 à 8 ([Tab] passe à la suivante).",
    ok: (p) => [0, 1, 2, 3, 4, 5, 6, 7].every((c) => v(pn(p, "Hat"), "volume", c) !== null) },
  { son: "Le hat", texte: "Sur cette ligne volume, sélectionne les colonnes 5 à 8 et duplique-les jusqu'au bout ([Alt+D] six fois).",
    ok: (p) => v(pn(p, "Hat"), "volume", 31) !== null },
  // les drums
  { son: "Les drums", texte: "Groupe les quatre : de la ligne volume de Hat, remonte jusqu'à Kick ([Maj+↑]) et [Alt+G].",
    ok: (p) => estGroupe(p.pistes[0]) && p.pistes[0].membres >= 4, nom: [0, "Drums"] },
  { son: "Les drums", texte: "Sur Drums : bitcrush [50] ([Alt+P], [C]), reverb [6] et delay [5]. Toute la batterie passe par une vieille machine.",
    ok: (p) => effets(groupe(p, "Drums"), "crush", "reverb", "echo") },
  // la basse
  { son: "La basse", texte: "La basse : [Alt+N], écris [saw] en colonne 1, puis allonge le son sur quatre colonnes ([Maj+→] trois fois, [Alt+F]).",
    ok: (p) => v(derniere(p), "onde", 0) === "sci" && (sonEn(p, p.pistes.length - 1, 0)?.fin ?? 0) >= 4, nom: [5, "Bass"] },
  { son: "La basse", texte: "Une note [A1] en colonne 1 ([Alt+P], [N]).", ok: (p) => v(pn(p, "Bass"), "note", 0) === 33 },
  { son: "La basse", texte: "Copie la basse ([Ctrl+Espace], [Ctrl+C]) et colle-la en colonnes 11 et 27. Change leurs notes en [C2] et [G1].",
    ok: (p) => commence(pn(p, "Bass"), 10, 26) && v(pn(p, "Bass"), "note", 10) === 36 && v(pn(p, "Bass"), "note", 26) === 31 },
  { son: "La basse", texte: "Un filtre qui s'ouvre et se referme à chaque colonne : un lowpass ([Alt+P], [L]), [15 70 15] en colonne 1, copié ([Ctrl+C]) sur toute la ligne ([Origine], [Maj+Fin], [Ctrl+V]).",
    ok: (p) => [0, 10, 26].every((c) => Array.isArray(v(pn(p, "Bass"), "filtre", c))) },
  { son: "La basse", texte: "Un pan ([Alt+P], [P]) : [20] en colonne 1 et [-20] en colonne 11. La basse bouge d'un côté à l'autre.",
    ok: (p) => v(pn(p, "Bass"), "pan", 0) > 0 && v(pn(p, "Bass"), "pan", 10) < 0 },
  { son: "La basse", texte: "Distortion [40], reverb [30] et delay [10].",
    ok: (p) => effets(pn(p, "Bass"), "distorsion", "reverb", "echo") },
  // l'arpège
  { son: "L'arpège", texte: "L'arpège tient dans un seul son : [Alt+N], écris [saw] en colonne 1, puis fusionne toute la ligne ([Origine], [Maj+Fin], [Alt+F]).",
    ok: (p) => v(derniere(p), "onde", 0) === "sci" && (sonEn(p, p.pistes.length - 1, 0)?.fin ?? 0) === 32, nom: [6, "Arp"] },
  { son: "L'arpège", texte: "Une note par colonne : ajoute une ligne note et écris [E4] [A3] [C4] [A3] dans les colonnes 1 à 4 ([Tab] entre chaque).",
    ok: (p) => notes(pn(p, "Arp"), 0, [E4, A3, C4, A3]) },
  { son: "L'arpège", texte: "Duplique ces quatre colonnes deux fois ([Alt+D]).", ok: (p) => notes(pn(p, "Arp"), 8, [E4, A3, C4, A3]) },
  { son: "L'arpège", texte: "La colonne 12 passe en [G3]. Écris [E4] [G3] [C4] [G3] dans les colonnes 13 à 16, puis duplique-les deux fois.",
    ok: (p) => notes(pn(p, "Arp"), 11, [G3, E4, G3, C4, G3]) && notes(pn(p, "Arp"), 20, [E4, G3, C4, G3]) },
  { son: "L'arpège", texte: "La fin de la phrase, colonnes 25 à 32 : [E4] [G3] [B3] [G3] [D4] [G3] [B3] [G3].",
    ok: (p) => notes(pn(p, "Arp"), 24, [E4, G3, B3, G3, D4, G3, B3, G3]) },
  { son: "L'arpège", texte: "Chaque note s'éteint un peu : un volume [30 20] en colonne 1, copié sur toute la ligne ([Ctrl+C], [Origine], [Maj+Fin], [Ctrl+V]).",
    ok: (p) => [0, 31].every((c) => tombe(v(pn(p, "Arp"), "volume", c))) },
  { son: "L'arpège", texte: "Pareil avec un lowpass [60 40] : chaque note se ferme en s'éteignant.",
    ok: (p) => [0, 31].every((c) => tombe(v(pn(p, "Arp"), "filtre", c))) },
  { son: "L'arpège", texte: "Un highpass à [40] et une resonance à [40], en colonne 1 : une seule valeur tient sur tout le son.",
    ok: (p) => effets(pn(p, "Arp"), "passehaut", "resonance") },
  { son: "L'arpège", texte: "Un pan qui balaie : ajoute-le, fusionne les colonnes 1 à 8 de sa ligne, écris [-80 80 -80] et duplique trois fois ([Alt+D]).",
    ok: (p) => [0, 8, 16, 24].every((c) => Array.isArray(v(pn(p, "Arp"), "pan", c))) && (caseEn(p, 6, "pan", 0)?.l ?? 0) >= 8 },
  { son: "L'arpège", texte: "Unison [40] ([Alt+P], [U]), distortion [80], reverb [100] et delay [100] : l'arpège devient un nuage.",
    ok: (p) => effets(pn(p, "Arp"), "unisson", "distorsion", "reverb", "echo") },
];

/** Les deux parcours : le tutoriel (première boucle) et le tutoriel avancé (la boucle d'exemple refaite). */
export const PARCOURS = {
  base: { etapes: BASE, fin: "Première boucle terminée", texteFin: "Ta boucle reste dans ce navigateur. Le menu ⋮ donne la liste des raccourcis." },
  avance: { etapes: AVANCE, fin: "Boucle refaite", texteFin: "C'est la boucle d'exemple. Tu sais sampler une batterie, grouper, dupliquer et faire glisser plusieurs valeurs dans une case. Alt+O replie une piste quand la feuille devient longue." },
};
