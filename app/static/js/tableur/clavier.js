// @ts-check
// Toutes les touches de la feuille. Les réflexes d'Excel d'abord (flèches, Ctrl, Maj, F2, Suppr, Ctrl+C/X/V,
// Ctrl+D/R, Ctrl+Z/Y, Ctrl+Entrée), puis les nôtres : Espace pour lire, / et * pour splitter et fusionner,
// Alt+… pour les pistes. La liste affichée à l'écran est dans feuille.html (dialogue « Raccourcis »).

import * as ed from "./edition.js";
import { basculerLecture, copierLien, ecouterCurseur, lancerExport, ouvrirMenuParam, samplerSel } from "./commandes.js";
import { annuler, app, contexte, dire, marquer, muter, retablir, saisie } from "./main.js";
import { ONDES, estGroupe, fenteA, ligneTete, sonA } from "./modele.js";
import { groupeDe } from "./groupes.js";
import * as pistes from "./pistes.js";
import { bouger, debutLigne, finLigne, tabuler } from "./selection.js";

const FLECHES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const EPS = 1e-6;

function aller(pos, etendre = false) {
  app.curseur = pos;
  if (!etendre) app.ancre = { ...pos };
  marquer();
}

const pisteCourante = () => app.rs[app.curseur.r];
const tete = (x) => x.param === ligneTete(x.piste);
/** Ligne de tête (note d'une piste, résumé d'un groupe) de la piste ip, ou -1 si elle est cachée. */
const rangTete = (ip) => app.rs.findIndex((x) => x.ip === ip && tete(x));

/** Ctrl+Espace : toutes les lignes de la piste sur la durée du son (ou des colonnes sélectionnées). */
function sonEntier() {
  const r = pisteCourante();
  const son = sonA(r.piste, app.curseur.t);
  const sel = contexte().sel;
  const [debut, fin] = son ? [son.debut, son.fin] : [Math.floor(sel.lo + EPS), Math.ceil(sel.hi - EPS)];
  const lignes = app.rs.map((x, i) => [x, i]).filter(([x]) => x.piste === r.piste);
  app.curseur = { r: lignes[0][1], t: debut + EPS }; // le curseur reste sur la note : Échap y revient
  app.ancre = { r: lignes[lignes.length - 1][1], t: fin - EPS };
  marquer();
}

function nouvellePiste() {
  let creee = null;
  muter((x) => {
    const res = pistes.ajouterPiste(x.projet);
    creee = res.piste;
    return res.message;
  });
  if (creee) aller({ r: rangTete(app.projet.pistes.length - 1), t: 0.5 });
}

/** Alt+G : groupe ce qui est sélectionné, curseur sur la tête du nouveau groupe ; Alt+Maj+G : défait le groupe. */
function grouper(defaire) {
  const ici = app.rs[app.curseur.r];
  if (defaire) {
    const groupe = estGroupe(ici.piste) ? ici.piste : groupeDe(app.projet, ici.piste);
    if (!groupe) return dire(`${ici.piste.nom} n'est dans aucun groupe.`, true);
    const ip = app.projet.pistes.indexOf(groupe);
    muter((x) => pistes.degrouper(x.projet, groupe));
    // on reste sur la piste, ou sur ce qui suivait la tête du groupe défait
    const ps = app.projet.pistes;
    const r = rangTete(ps.includes(ici.piste) ? ps.indexOf(ici.piste) : Math.min(ip, ps.length - 1));
    return r >= 0 && aller({ r, t: app.curseur.t });
  }
  const { sel } = contexte();
  const avant = new Set(app.projet.pistes);
  muter((x) => pistes.grouper(x.projet, app.rs.slice(sel.r0, sel.r1 + 1)));
  const nouveau = app.projet.pistes.findIndex((p) => !avant.has(p));
  if (nouveau >= 0) aller({ r: rangTete(nouveau), t: app.curseur.t });
}

/** @param {KeyboardEvent} e */
export function gererTouche(e) {
  if (saisie.actif || document.querySelector("dialog[open], :popover-open")) return;
  const actif = document.activeElement;
  if (actif && actif !== document.body && actif.id !== "feuille") return; // champs et boutons du panneau
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key;
  const lettre = k.length === 1 && /[a-z]/i.test(k) ? k.toLowerCase() : e.code.startsWith("Key") ? e.code.slice(3).toLowerCase() : "";
  const stop = () => e.preventDefault();
  const r = pisteCourante();

  if (e.altKey && !ctrl) {
    if (k === "ArrowUp" || k === "ArrowDown") {
      // touche maintenue : une seule étape dans l'historique
      return stop(), muter((x) => ed.incrementer(x, k === "ArrowUp" ? 1 : -1, e.shiftKey), e.repeat);
    }
    if (e.shiftKey && (k === "ArrowRight" || k === "ArrowLeft")) {
      stop();
      muter(() => pistes.deplier(r.piste, k === "ArrowRight"));
      return aller({ r: rangTete(r.ip), t: app.curseur.t });
    }
    if (k === "PageUp" || k === "PageDown") {
      stop();
      const tetes = app.rs.flatMap((x, i) => (tete(x) ? [i] : []));
      const cible = tetes[tetes.indexOf(rangTete(r.ip)) + (k === "PageDown" ? 1 : -1)];
      return cible !== undefined && aller({ r: cible, t: app.curseur.t });
    }
    if (k === "Delete" || k === "Backspace") {
      stop();
      const rang = app.curseur.r;
      muter((x) => (tete(r) ? pistes.supprimerPiste(x.projet, r.piste) : pistes.supprimerParam(r.piste, r.param)));
      return aller({ r: Math.max(0, Math.min(rang - 1, app.rs.length - 1)), t: app.curseur.t });
    }
    const alt = {
      n: nouvellePiste,
      c: () => muter(() => pistes.couleurSuivante(r.piste)),
      m: () => muter(() => pistes.basculerMuet(r.piste)),
      s: () => muter(() => pistes.basculerSolo(app.projet, r.piste)),
      p: () => ouvrirMenuParam(r.ip),
      g: () => grouper(e.shiftKey),
    }[lettre];
    if (alt) return stop(), alt();
    return;
  }

  if (ctrl) {
    if (k in FLECHES) return stop(), aller(bouger(app.rs, app.curseur, ...FLECHES[k], true), e.shiftKey);
    if (k === "Home") return stop(), aller(debutLigne(app.rs, 0), e.shiftKey);
    if (k === "End") return stop(), aller(finLigne(app.rs, app.rs.length - 1), e.shiftKey);
    if (k === " ") return stop(), sonEntier();
    if (k === "Enter") return;
    const avecCtrl = {
      a: () => {
        app.ancre = debutLigne(app.rs, 0);
        app.curseur = finLigne(app.rs, app.rs.length - 1);
        marquer();
      },
      z: () => (e.shiftKey ? retablir() : annuler()),
      y: retablir,
      d: () => muter(ed.recopierBas),
      r: () => muter(ed.recopierDroite),
      g: () => muter(ed.basculerMode),
      s: () => (e.shiftKey ? samplerSel() : copierLien()),
      e: () => e.shiftKey && lancerExport(),
      f: () => e.shiftKey && muter(ed.figer),
    }[lettre];
    if (lettre === "v" && e.shiftKey) app.collerUnParam = true; // l'événement paste suit
    if (avecCtrl) return stop(), avecCtrl();
    return; // Ctrl+C, X, V : événements natifs copy, cut, paste (main.js)
  }

  if (k in FLECHES) return stop(), aller(bouger(app.rs, app.curseur, ...FLECHES[k], false), e.shiftKey);
  if (k === "Tab") return stop(), aller(tabuler(app.rs, app.curseur, e.shiftKey ? -1 : 1));
  if (k === "Enter") return stop(), aller(bouger(app.rs, app.curseur, 0, e.shiftKey ? -1 : 1, false));
  if (k === "Home") return stop(), aller(debutLigne(app.rs, app.curseur.r), e.shiftKey);
  if (k === "End") return stop(), aller(finLigne(app.rs, app.curseur.r), e.shiftKey);
  if (k === "Escape") return aller(app.curseur);
  if (k === "F2") return stop(), saisie.commencer(null);
  if (k === "Delete" || k === "Backspace") return stop(), muter(ed.viderSel);
  if (k === " ") {
    stop();
    if (!e.repeat) e.shiftKey ? ecouterCurseur() : basculerLecture();
    return;
  }
  if (k === "/") {
    // le curseur reste sur la première moitié : → mène à la seconde
    stop();
    const f = fenteA(r.ligne, app.curseur.t);
    muter(ed.splitterSel);
    if (contexte().sel.seule) aller({ r: app.curseur.r, t: f.debut + (f.fin - f.debut) / 4 });
    return;
  }
  if (k === "*") return stop(), muter(ed.fusionnerSel);
  if (k === "?") return stop(), /** @type {HTMLDialogElement} */ (document.getElementById("raccourcis")).showModal();
  if (r.param === "onde") {
    // minuscule ou chiffre : une onde tout de suite ; S majuscule commence le nom d'un sample (S1, S2…)
    if (k === "S" && app.projet.samples.length) return stop(), saisie.commencer(k);
    const onde = ONDES.find((o) => o.touche === k.toLowerCase()) ?? ONDES[Number(k) - 1];
    if (onde) return stop(), muter((x) => ed.choisirOnde(x, onde.id));
  }
  if (k.length === 1 && !e.repeat) {
    stop();
    saisie.commencer(k);
  }
}
