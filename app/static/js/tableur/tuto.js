// @ts-check
// Le tutoriel : jusqu'à la première boucle, un son à la fois (kick, snare, basse, lead). Chaque étape se valide
// toute seule en regardant la feuille ; on peut la passer. La progression est gardée dans le localStorage.

import { fentes, nouveauProjet, sons } from "./modele.js";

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

const ETAPES = [
  { son: "Un kick", texte: "La première ligne du Kick, l'onde, dit quand il y a du son. Descends sur sa ligne note ([↓]), tape [C3] puis [Entrée] : l'onde se remplit toute seule.",
    ok: (p) => sonEn(p, 0, 0) },
  { son: "Un kick", texte: "Remonte sur la note avec [↑] et splitte la case avec [Alt+S] : elle se coupe en deux parties.",
    ok: (p) => caseEn(p, 0, "note", 0)?.p.length >= 2 },
  { son: "Un kick", texte: "Va sur la deuxième partie avec [→] et écris une note bien plus grave, [C1]. La hauteur chute d'un coup : c'est un kick.",
    ok: (p) => {
      const k = caseEn(p, 0, "note", 0);
      return k && k.p.length >= 2 && k.p[0].v !== null && k.p[1].v !== null && k.p[1].v <= k.p[0].v - 12;
    } },
  { son: "Un kick", texte: "Écoute-le seul avec [Alt+E].", evenement: "ecoute" },
  { son: "Un kick", texte: "Copie la case avec [Ctrl+C], puis colle-la avec [Ctrl+V] en colonnes 5, 9 et 13 : un kick par temps. Plus vite : sélectionne les colonnes 5 à 16 ([Maj+→]) avant de coller, le kick se répète.",
    ok: (p) => [4, 8, 12].every((c) => sonEn(p, 0, c)) },
  { son: "Une snare", texte: "Crée une deuxième piste avec [Alt+N].", ok: (p) => p.pistes.length >= 2, nom: [1, "Snare"] },
  { son: "Une snare", texte: "Le curseur est sur son onde. Va en colonne 5 et appuie sur [Alt+↑] : un son apparaît. Change d'onde avec [Alt+↑] ou [Alt+↓] jusqu'à « bruit ». Pas besoin de note pour une snare.",
    ok: (p) => valeurs(p, 1, "onde", 4).includes("bru") },
  { son: "Une snare", texte: "Ajoute-lui un volume : [Alt+P], [↓] jusqu'à « volume », [Entrée]. Écris [90] en colonne 5, splitte avec [Alt+S] et écris [0] dans la seconde partie : le son s'éteint en glissant.",
    ok: (p) => {
      const v = valeurs(p, 1, "volume", 4);
      return v.length >= 2 && v[v.length - 1] < v[0];
    } },
  { son: "Une snare", texte: "Sélectionne le son entier avec [Ctrl+Espace], copie-le, et colle-le en colonne 13 depuis la ligne onde.",
    ok: (p) => sonEn(p, 1, 12) },
  { son: "Une basse statique", texte: "Une troisième piste avec [Alt+N]. Ajoute-lui une note ([Alt+P] puis [Entrée]) et écris [A1] en colonne 1 : l'onde se remplit au-dessus.",
    ok: (p) => sonEn(p, 2, 0), nom: [2, "Basse"] },
  { son: "Une basse statique", texte: "Allonge le son : remonte sur l'onde, sélectionne ses colonnes 1 à 4 ([Maj+→] trois fois) et fusionne avec [Alt+F].",
    ok: (p) => (sonEn(p, 2, 0)?.fin ?? 0) >= 2 },
  { son: "Une basse statique", texte: "Toujours sur l'onde, [Alt+↑] jusqu'à « dent de scie » : un son plus riche.",
    ok: (p) => {
      const son = sonEn(p, 2, 0);
      return son && fentes(p.pistes[2].lignes.onde).some((f) => f.v === "sci" && f.debut < son.fin);
    } },
  { son: "Une basse statique", texte: "Ajoute un filtre : [Alt+P] puis « filtre ». Écris [15] en colonne 1 de sa ligne et [70] en colonne 4 : la courbe se dessine entre les deux.",
    ok: (p) => {
      const ligne = p.pistes[2]?.lignes.filtre;
      const son = sonEn(p, 2, 0);
      return ligne && son && new Set(fentes(ligne).filter((f) => f.v !== null && f.debut < son.fin).map((f) => f.v)).size >= 2;
    } },
  { son: "Une basse statique", texte: "Recopie la basse : [Ctrl+Espace] sur l'onde, [Ctrl+C], puis [Ctrl+V] en colonne 9. Change sa note en [G1].",
    ok: (p) => sonEn(p, 2, 8) },
  { son: "Un lead", texte: "Dernière piste, [Alt+N], avec une note ([Alt+P] puis [Entrée]). Écris une mélodie de quatre notes, par exemple [E5] [Tab] [Tab] [G5]… [Tab] passe à la colonne suivante.",
    ok: (p) => (p.pistes[3] ? sons(p.pistes[3]).length >= 4 : false), nom: [3, "Lead"] },
  { son: "Un lead", texte: "Ajoute de l'écho : [Alt+P] puis « écho ». Écris [40] dans sa première case, sélectionne la ligne jusqu'au bout ([Ctrl+Maj+→]) et recopie vers la droite ([Alt+R]).",
    ok: (p) => {
      const ligne = p.pistes[3]?.lignes.echo;
      return ligne && fentes(ligne).filter((f) => f.v > 0).length >= 2;
    } },
  { son: "La boucle", texte: "Lance la boucle avec [Espace]. Espace encore pour l'arrêter.", evenement: "lecture" },
];

function paragraphe(texte) {
  const p = document.createElement("p");
  for (const morceau of texte.split(/(\[[^\]]+\])/)) {
    if (morceau.startsWith("[")) {
      const kbd = document.createElement("kbd");
      kbd.textContent = morceau.slice(1, -1);
      p.append(kbd);
    } else p.append(morceau);
  }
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
    if (fini) {
      bouton("Exporter en WAV", () => this.actions.exporter());
      bouton("Fermer le tutoriel", () => this.fermer());
    } else {
      bouton("Passer cette étape", () => this.avancer());
      bouton("Fermer le tutoriel", () => this.fermer());
    }
    const texte = fini
      ? "Alt+L copie le lien de la feuille pour la partager ; « Exporter en WAV » la garde en fichier audio."
      : e.texte;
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

  /** Écoute, lecture, lien, export. */
  signaler(evenement) {
    const e = ETAPES[this.etape];
    if (this.ouvert && e?.evenement === evenement) this.avancer();
  }
}
