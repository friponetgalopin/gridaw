// @ts-check
// Le tutoriel : d'une piste vide à la première boucle, un son à la fois (kick, snare, basse, lead), en écoutant.
// Chaque étape se valide toute seule en regardant la feuille ; on peut la passer. La progression est gardée dans
// le localStorage.

import { fentes, nouveauProjet, sons } from "./modele.js";
import { avecTouches } from "./touches.js";

const CLE = "gridaw:tuto";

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

const ETAPES = [
  { son: "Un premier son", texte: "La feuille se joue de gauche à droite, colonne après colonne. La ligne onde de la piste dit quand il y a du son. Le curseur est en colonne 1 : pose un son avec [Alt+↑].",
    ok: (p) => sonEn(p, 0, 0) },
  ecoute("Un premier son", "Écoute-le : [Espace] lance la boucle, [Espace] l'arrête."),
  { son: "Un premier son", texte: "Ce son est un triangle. Appuie sur [Alt+↓] : il devient un sinus, plus doux.",
    ok: (p) => valeurs(p, 0, "onde", 0).includes("sin") },
  ecoute("Un premier son", "Écoute la différence avec [Espace]."),
  { son: "Une note", texte: "Le son joue en C3 : la notation anglaise du do de la 3ᵉ octave (do3). Pour changer de note, ajoute une ligne note : [Alt+P], puis [Entrée] sur « note ».",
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
  { son: "Une snare", texte: "Une snare, c'est du bruit : appuie sur [Alt+↓] jusqu'à « bruit ».",
    ok: (p) => valeurs(p, 1, "onde", 4).includes("bru") },
  ecoute("Une snare", "Écoute avec [Espace] : un souffle qui s'arrête net."),
  { son: "Une snare", texte: "Ajoute une ligne volume : [Alt+P], [↓] jusqu'à « volume », [Entrée].",
    ok: (p) => aLigne(p, 1, "volume") },
  { son: "Une snare", texte: "Le curseur est sur la ligne volume, en colonne 5. Écris [90] puis [Entrée].",
    ok: (p) => valeurs(p, 1, "volume", 4).includes(90) },
  { son: "Une snare", texte: "Splitte la case de volume avec [Alt+S].",
    ok: (p) => caseEn(p, 1, "volume", 4)?.p.length >= 2 },
  { son: "Une snare", texte: "Va sur la seconde partie avec [→], écris [0] puis [Entrée] : le volume descend en glissant de 90 à 0.",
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
  { son: "Une basse", texte: "Passe à la dent de scie, un son plus riche : [Alt+↑] deux fois.",
    ok: (p) => {
      const son = sonEn(p, 2, 0);
      return son && fentes(p.pistes[2].lignes.onde).some((f) => f.v === "sci" && f.debut < son.fin);
    } },
  { son: "Une basse", texte: "Ajoute une ligne note ([Alt+P], [Entrée]) et écris [A1] en colonne 1 : un la très grave.",
    ok: (p) => valeurs(p, 2, "note", 0).includes(33) },
  ecoute("Une basse", "Écoute avec [Espace]."),
  { son: "Une basse", texte: "Ajoute un filtre : [Alt+P], puis « filtre » avec les flèches et [Entrée].",
    ok: (p) => aLigne(p, 2, "filtre") },
  { son: "Une basse", texte: "Sur la ligne filtre, écris [15] en colonne 1 et [70] en colonne 4 : le filtre s'ouvre en glissant entre les deux.",
    ok: (p) => {
      const ligne = p.pistes[2]?.lignes.filtre;
      const son = sonEn(p, 2, 0);
      return ligne && son && new Set(fentes(ligne).filter((f) => f.v !== null && f.debut < son.fin).map((f) => f.v)).size >= 2;
    } },
  ecoute("Une basse", "Écoute avec [Espace] : le son s'ouvre."),
  { son: "Une basse", texte: "Recopie la basse en colonne 9 ([Ctrl+Espace] sur l'onde, [Ctrl+C], [Ctrl+V]), puis change sa note en [G1].",
    ok: (p) => sonEn(p, 2, 8) && valeurs(p, 2, "note", 8).includes(31) },
  { son: "Une mélodie", texte: "Dernière piste : [Alt+N], puis une ligne note avec [Alt+P] et [Entrée].",
    ok: (p) => aLigne(p, 3, "note"), nom: [3, "Lead"] },
  { son: "Une mélodie", texte: "Écris quatre notes sur la ligne note, par exemple [E5] [Tab] [Tab] [G5]… [Tab] passe à la colonne suivante ; chaque note crée son son.",
    ok: (p) => (p.pistes[3] ? sons(p.pistes[3]).length >= 4 : false) },
  ecoute("Une mélodie", "Écoute ta mélodie avec [Espace]."),
  { son: "Une mélodie", texte: "Ajoute de l'écho : [Alt+P], puis « écho ».", ok: (p) => aLigne(p, 3, "echo") },
  { son: "Une mélodie", texte: "Écris [40] dans la première case d'écho, sélectionne jusqu'au bout ([Ctrl+Maj+→]) et recopie vers la droite avec [Alt+D].",
    ok: (p) => {
      const ligne = p.pistes[3]?.lignes.echo;
      return ligne && fentes(ligne).filter((f) => f.v > 0).length >= 2;
    } },
  ecoute("La boucle", "Lance toute la boucle avec [Espace]."),
];

function paragraphe(texte) {
  const p = document.createElement("p");
  p.append(avecTouches(texte));
  return p;
}

export class Tuto {
  /** @param {HTMLElement} zone */
  constructor(zone, actions) {
    this.zone = zone;
    this.actions = actions;
    this.etape = 0;
    this.ouvert = false;
  }

  /** Au chargement : reprend là où on en était, ou démarre si c'est la première visite. */
  reprendre(premiereVisite) {
    const garde = localStorage.getItem(CLE);
    if (garde !== null && /^\d+$/.test(garde) && Number(garde) <= ETAPES.length) {
      this.etape = Number(garde);
      this.afficher(true);
    } else if (premiereVisite) this.afficher(true);
  }

  /** Bouton « Tutoriel » : repart d'une feuille neuve (la précédente reste dans Ctrl+Z). */
  ouvrir() {
    this.etape = 0;
    this.actions.remplacer(nouveauProjet());
    this.afficher(true);
  }

  fermer() {
    this.afficher(false);
    localStorage.setItem(CLE, "fermé");
  }

  afficher(ouvert) {
    this.ouvert = ouvert;
    this.zone.hidden = !ouvert;
    if (!ouvert) return;
    localStorage.setItem(CLE, String(this.etape));
    const fini = this.etape >= ETAPES.length;
    const e = ETAPES[this.etape];
    const progres = document.createElement("div");
    progres.className = "tuto-progres";
    const barre = document.createElement("div");
    barre.style.setProperty("--fait", String(this.etape / ETAPES.length));
    progres.append(barre);
    const titre = document.createElement("h2");
    titre.textContent = fini ? "Première boucle terminée" : e.son;
    const etape = document.createElement("p");
    etape.className = "tuto-etape";
    etape.textContent = fini ? "Tutoriel" : `Étape ${this.etape + 1} sur ${ETAPES.length}`;
    const boutons = document.createElement("div");
    boutons.className = "boutons";
    const bouton = (texte, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bouton";
      b.textContent = texte;
      b.addEventListener("click", fn);
      boutons.append(b);
    };
    if (!fini) bouton("Passer cette étape", () => this.avancer());
    bouton("Fermer le tutoriel", () => this.fermer());
    const texte = fini ? "Ta boucle reste dans ce navigateur. Le bouton ? donne la liste des raccourcis." : e.texte;
    this.zone.replaceChildren(etape, progres, titre, paragraphe(texte), boutons);
  }

  avancer() {
    const e = ETAPES[this.etape];
    this.etape++; // avant de renommer : le renommage redéclenche verifier()
    if (e?.nom) this.actions.renommer(...e.nom);
    this.afficher(true);
    this.zone.classList.remove("valide");
    void this.zone.offsetWidth;
    this.zone.classList.add("valide");
  }

  /** Après chaque modification de la feuille. */
  verifier(projet) {
    const e = ETAPES[this.etape];
    if (this.ouvert && e?.ok && e.ok(projet)) this.avancer();
  }

  /** Lecture, copie. */
  signaler(evenement) {
    const e = ETAPES[this.etape];
    if (this.ouvert && e?.evenement === evenement) this.avancer();
  }
}
