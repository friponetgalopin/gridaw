// @ts-check
// Saisie dans une case, comme dans Excel : taper remplace le contenu (mode « Entrer », les flèches valident et
// bougent), F2 modifie le contenu (mode « Modifier », les flèches bougent dans le texte). Entrée valide et
// descend, Tab valide et va à droite (de la dernière case, revient à la première), Ctrl+Entrée écrit dans toute la sélection, Échap annule.

import { ecrire, viderSel } from "./edition.js";
import { app, dire, marquer, mode, muter, rafraichir } from "./main.js";
import { fenteA, lireValeur, texteValeur } from "./modele.js";
import { bouger, tabuler } from "./selection.js";

export class Saisie {
  /** @param {HTMLElement} cadre @param {HTMLElement} feuille */
  constructor(cadre, feuille) {
    this.cadre = cadre;
    this.feuille = feuille;
    this.input = document.createElement("input");
    this.input.className = "saisie";
    this.input.hidden = true;
    this.input.autocomplete = "off";
    this.input.spellcheck = false;
    this.input.setAttribute("aria-label", "Valeur de la case");
    cadre.append(this.input);
    this.actif = false;
    this.modifier = false;
    this.input.addEventListener("keydown", (e) => this.touche(e));
    this.input.addEventListener("blur", () => this.valider());
  }

  /** texte : la première touche tapée (mode Entrer), ou null pour modifier le contenu (F2, double-clic). */
  commencer(texte) {
    rafraichir();
    const p = this.feuille.querySelector(".partie.curseur");
    if (!p) return;
    const r = app.rs[app.curseur.r];
    const refus = r.param === "resume" && lireValeur(r.param, "");
    if (refus && "erreur" in refus) return dire(refus.erreur, true);
    const pr = p.getBoundingClientRect();
    const cr = this.cadre.getBoundingClientRect();
    const s = this.input.style;
    s.left = `${pr.left - cr.left + this.cadre.scrollLeft}px`;
    s.top = `${pr.top - cr.top + this.cadre.scrollTop}px`;
    s.width = `${pr.width}px`;
    s.height = `${pr.height}px`;
    this.modifier = texte === null;
    this.input.value = texte ?? texteValeur(r.param, fenteA(r.ligne, app.curseur.t).v);
    this.input.hidden = false;
    this.actif = true;
    this.input.focus();
    mode(this.modifier ? "Modifier" : "Entrer");
  }

  fermer() {
    this.actif = false;
    this.input.hidden = true;
    mode();
  }

  /** Écrit la valeur (vide = vider la partie), puis déplace le curseur avec vers(rangs, position).
   *  insister (touches) : une valeur illisible garde la case ouverte ; sinon (clic ailleurs) elle est abandonnée. */
  valider(vers = null, partout = false, insister = false) {
    if (!this.actif) return;
    const texte = this.input.value;
    const lu = texte.trim() ? lireValeur(app.rs[app.curseur.r].param, texte, app.projet.samples.map((s) => s.nom)) : {};
    if ("erreur" in lu) {
      dire(lu.erreur, true);
      if (insister) return this.input.select();
    }
    this.fermer();
    if ("erreur" in lu) return this.feuille.focus();
    if (texte.trim()) muter((x) => ecrire(x, texte, partout));
    else if (this.modifier) muter((x) => viderSel(x));
    if (vers) {
      app.curseur = vers(app.rs, app.curseur);
      app.ancre = { ...app.curseur };
    }
    marquer();
    this.feuille.focus();
  }

  /** @param {KeyboardEvent} e */
  touche(e) {
    e.stopPropagation();
    const fleches = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) this.valider(null, true, true);
      else this.valider((rs, p) => bouger(rs, p, 0, e.shiftKey ? -1 : 1, false), false, true);
    } else if (e.key === "Tab") {
      e.preventDefault();
      this.valider((rs, p) => tabuler(rs, p, e.shiftKey ? -1 : 1), false, true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      this.fermer();
      this.feuille.focus();
    } else if (e.key in fleches && !this.modifier) {
      e.preventDefault();
      const [dx, dy] = fleches[e.key];
      this.valider((rs, p) => bouger(rs, p, dx, dy, false), false, true);
    }
  }
}
