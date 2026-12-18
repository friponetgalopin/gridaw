// @ts-check
// Les tutoriels, à côté de la feuille : une étape à la fois (etapes.js), qu'on peut passer. Ils partent d'une
// piste vide. La progression est gardée dans le localStorage.

import { PARCOURS } from "./etapes.js";
import { nouveauProjet } from "./modele.js";
import { avecTouches, clavier } from "./touches.js";

const CLE = "gridaw:tuto";

function paragraphe(texte) {
  const p = document.createElement("p");
  // jeu zqsd : les lettres sont des opérations, la saisie s'ouvre avec Entrée
  p.append(avecTouches(clavier.preset === "zqsd" ? texte.replace(/([Éé])cris \[/g, "[Entrée] puis écris [") : texte));
  return p;
}

export class Tuto {
  /** @param {HTMLElement} zone */
  constructor(zone, actions) {
    this.zone = zone;
    this.actions = actions;
    this.parcours = "base";
    this.etape = 0;
    this.ouvert = false;
  }

  get etapes() {
    return PARCOURS[this.parcours].etapes;
  }

  /** Au chargement : reprend là où on en était (« base:12 », « avance:3 »), ou démarre à la première visite. */
  reprendre(premiereVisite) {
    const garde = /^(?:(base|avance):)?(\d+)$/.exec(localStorage.getItem(CLE) ?? "");
    if (garde && Number(garde[2]) <= PARCOURS[garde[1] ?? "base"].etapes.length) {
      this.parcours = garde[1] ?? "base";
      this.etape = Number(garde[2]);
      this.afficher(true);
    } else if (premiereVisite) this.afficher(true);
  }

  /** Boutons « Tutoriel » et « Tutoriel avancé » : repart d'une feuille neuve (la précédente reste dans Ctrl+Z). */
  ouvrir(parcours) {
    this.parcours = parcours;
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
    localStorage.setItem(CLE, `${this.parcours}:${this.etape}`);
    const { etapes, fin, texteFin } = PARCOURS[this.parcours];
    const fini = this.etape >= etapes.length;
    const e = etapes[this.etape];
    const progres = document.createElement("div");
    progres.className = "tuto-progres";
    const barre = document.createElement("div");
    barre.style.setProperty("--fait", String(this.etape / etapes.length));
    progres.append(barre);
    const titre = document.createElement("h2");
    titre.textContent = fini ? fin : e.son;
    const etape = document.createElement("p");
    etape.className = "tuto-etape";
    const nom = this.parcours === "avance" ? "Tutoriel avancé" : "Tutoriel";
    etape.textContent = fini ? nom : `${nom}, étape ${this.etape + 1} sur ${etapes.length}`;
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
    this.zone.replaceChildren(etape, progres, titre, paragraphe(fini ? texteFin : e.texte), boutons);
  }

  avancer() {
    const e = this.etapes[this.etape];
    this.etape++; // avant de renommer : le renommage redéclenche verifier()
    if (e?.nom) this.actions.renommer(...e.nom);
    this.afficher(true);
    this.zone.classList.remove("valide");
    void this.zone.offsetWidth;
    this.zone.classList.add("valide");
  }

  /** Après chaque modification de la feuille. */
  verifier(projet) {
    const e = this.etapes[this.etape];
    if (this.ouvert && e?.ok && e.ok(projet)) this.avancer();
  }

  /** Lecture, copie. */
  signaler(evenement) {
    const e = this.etapes[this.etape];
    if (this.ouvert && e?.evenement === evenement) this.avancer();
  }
}
