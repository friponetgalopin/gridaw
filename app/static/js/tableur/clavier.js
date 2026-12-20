// @ts-check
// Toutes les touches de la feuille. Jeu classique : une opération = Alt+lettre ; Alt+flèches change la valeur
// (↑↓) ou décale la sélection (←→). Sans Alt : déplacer le curseur et la sélection, écrire, Espace pour lire,
// Ctrl+Z/Y/C/X/V. Jeu zqsd : voir plus bas. La liste à l'écran est dans feuille.html (dialogue « Raccourcis »).

import * as ed from "./edition.js";
import { basculerLecture, ouvrirMenuParam, samplerSel } from "./commandes.js";
import { enregistrer } from "./fichiers.js";
import { annuler, app, contexte, dire, marquer, muter, retablir, saisie } from "./main.js";
import { fenteA, ligneTete, sonA } from "./modele.js";
import { clavier } from "./touches.js";
import * as pistes from "./pistes.js";
import { bouger, centre, colonnes, debutLigne, finLigne, tabuler } from "./selection.js";

const FLECHES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const EPS = 1e-6;

function aller(pos, etendre = false) {
  app.curseur = pos;
  if (!etendre) app.ancre = { ...pos };
  marquer();
}

const pisteCourante = () => app.rs[app.curseur.r];
const tete = (x) => x.param === ligneTete(x.piste);
/** Ligne de tête (onde d'une piste, résumé d'un groupe) de la piste ip, ou -1 si elle est cachée. */
const rangTete = (ip) => app.rs.findIndex((x) => x.ip === ip && tete(x));

/** Ctrl+Espace : toutes les lignes de la piste sur la durée du son (ou des colonnes sélectionnées). */
function sonEntier() {
  const r = pisteCourante();
  const son = sonA(r.piste, app.curseur.t);
  const sel = contexte().sel;
  const [debut, fin] = son ? [son.debut, son.fin] : [Math.floor(sel.lo + EPS), Math.ceil(sel.hi - EPS)];
  const lignes = app.rs.map((x, i) => [x, i]).filter(([x]) => x.piste === r.piste);
  app.curseur = { r: lignes[0][1], t: debut + EPS }; // le curseur reste sur l'onde : Échap y revient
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

/** Alt+G : groupe ce qui est sélectionné, curseur sur la tête du nouveau groupe. */
function grouper() {
  const { sel } = contexte();
  const avant = new Set(app.projet.pistes);
  muter((x) => pistes.grouper(x.projet, app.rs.slice(sel.r0, sel.r1 + 1)));
  const nouveau = app.projet.pistes.findIndex((p) => !avant.has(p));
  if (nouveau >= 0) aller({ r: rangTete(nouveau), t: app.curseur.t });
}

/** Alt+X : retire la ligne ; sur la ligne de tête, la piste entière, ou le groupe (son contenu reste). */
function supprimer(r) {
  const rang = app.curseur.r;
  muter((x) => (tete(r) ? pistes.supprimerPiste(x.projet, r.piste) : pistes.supprimerParam(r.piste, r.param)));
  aller({ r: Math.max(0, Math.min(rang - 1, app.rs.length - 1)), t: app.curseur.t });
}

/** Alt+S : le curseur reste sur la première moitié, → mène à la seconde. */
function splitter() {
  const f = fenteA(pisteCourante().ligne, app.curseur.t);
  muter(ed.splitterSel);
  if (contexte().sel.seule) aller({ r: app.curseur.r, t: f.debut + (f.fin - f.debut) / 4 });
}

/** Curseur et ancre glissent de d colonnes (bornés à la feuille), recentrés dans leur partie. */
function glisser(d, avant) {
  // depuis les places d'avant : changement() a déjà recentré curseur et ancre dans la case déplacée
  [app.curseur, app.ancre].forEach((pos, i) => (pos.t = centre(fenteA(app.rs[pos.r].ligne, Math.min(avant[i] + d, app.projet.pas - 1e-6)))));
  marquer();
}

/** Décale (Alt+←/→) ou duplique (Alt+D) ; si c'est fait, la sélection suit. Touche maintenue : une étape. */
function deplacer(fn, d, suite = false) {
  let fait = false;
  const avant = [app.curseur.t, app.ancre.t];
  muter((x) => {
    const m = fn(x);
    fait = /^(Décalé|Dupliqué)/.test(m);
    return m;
  }, suite);
  if (fait) glisser(d, avant);
}

/** Les opérations, par leur lettre dans le jeu classique (Alt+lettre). */
function operation(nom, r) {
  const [c0, c1] = colonnes(contexte().sel);
  const ops = {
    n: nouvellePiste,
    p: () => ouvrirMenuParam(r.ip),
    x: () => supprimer(r),
    g: grouper,
    o: () => {
      muter(() => pistes.deplier(r.piste, !r.piste.ouverte));
      aller({ r: rangTete(r.ip), t: app.curseur.t });
    },
    c: () => muter(() => pistes.couleurSuivante(r.piste)),
    s: splitter,
    f: () => muter(ed.fusionnerSel),
    d: () => deplacer(ed.dupliquer, c1 - c0),
    a: samplerSel,
  };
  return ops[nom];
}

/** Une opération, ou un geste répétable : monter, baisser la valeur, décaler à gauche, à droite. */
function faire(nom, e, r) {
  if (nom === "monter" || nom === "baisser") return muter((x) => ed.incrementer(x, nom === "monter" ? 1 : -1, e.shiftKey), e.repeat);
  if (nom === "gauche" || nom === "droite") {
    const d = nom === "gauche" ? -1 : 1;
    return deplacer((x) => ed.decaler(x, d), d, e.repeat);
  }
  if (!e.repeat) operation(nom, r)?.();
}

// Jeu « zqsd » : une lettre seule par opération, Z Q S D pour bouger. Les lettres ne commencent plus la saisie :
// Entrée l'ouvre (un chiffre aussi). Les Alt+lettre du jeu classique marchent toujours.
const ZQSD_BOUGER = { z: "ArrowUp", q: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };
const ZQSD = { e: "monter", a: "baisser", w: "gauche", x: "droite", t: "s", b: "d", r: "a", k: "x" };
for (const l of "npgocf") ZQSD[l] = l;
const ALT_FLECHES = { ArrowUp: "monter", ArrowDown: "baisser", ArrowLeft: "gauche", ArrowRight: "droite" };

// La lettre d'une touche, quelle que soit la disposition (AZERTY : la touche A a le code KeyQ). Sur Mac, Option+A
// tape « æ » : on demande alors au navigateur la lettre de la touche (Chrome, Edge), sinon on prend le code.
let disposition = null;
/** @type {any} */ (navigator).keyboard?.getLayoutMap?.().then((m) => (disposition = m)).catch(() => {});
function lettreDe(e) {
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase();
  const l = disposition?.get(e.code) ?? (e.code.startsWith("Key") ? e.code.slice(3) : "");
  return /^[a-z]$/i.test(l) ? l.toLowerCase() : "";
}

/** @param {KeyboardEvent} e */
export function gererTouche(e) {
  if (saisie.actif || document.querySelector("dialog[open], :popover-open")) return;
  const actif = document.activeElement;
  if (actif && actif !== document.body && actif.id !== "feuille") {
    // après un clic sur un bouton, les Alt+… reviennent quand même à la feuille (sinon Chrome les prend) ;
    // les champs gardent leurs touches, et un bouton garde Espace et Entrée
    if (!e.altKey || actif.matches("input, select, textarea, [contenteditable]")) return;
    document.getElementById("feuille")?.focus();
  }
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key;
  const lettre = lettreDe(e);
  const stop = () => e.preventDefault();
  const r = pisteCourante();

  if (e.altKey && !ctrl) {
    if (k in ALT_FLECHES) return stop(), faire(ALT_FLECHES[k], e, r);
    if (k === "PageUp" || k === "PageDown") {
      stop();
      const tetes = app.rs.flatMap((x, i) => (tete(x) ? [i] : []));
      const cible = tetes[tetes.indexOf(rangTete(r.ip)) + (k === "PageDown" ? 1 : -1)];
      return cible !== undefined && aller({ r: cible, t: app.curseur.t });
    }
    if (!operation(lettre, r)) return;
    stop();
    return faire(lettre, e, r);
  }

  if (ctrl) {
    if (k in FLECHES) return stop(), aller(bouger(app.rs, app.curseur, ...FLECHES[k], true), e.shiftKey);
    if (k === "Home") return stop(), aller(debutLigne(app.rs, 0), e.shiftKey);
    if (k === "End") return stop(), aller(finLigne(app.rs, app.rs.length - 1), e.shiftKey);
    if (k === " ") return stop(), sonEntier();
    if (lettre === "a") {
      stop();
      app.ancre = debutLigne(app.rs, 0);
      app.curseur = finLigne(app.rs, app.rs.length - 1);
      return marquer();
    }
    if (lettre === "z") return stop(), e.shiftKey ? retablir() : annuler();
    if (lettre === "y") return stop(), retablir();
    if (lettre === "s") return stop(), enregistrer();
    if (lettre === "o") return stop(), document.getElementById("fichier-gdw")?.click();
    return; // Ctrl+C, X, V : événements natifs copy, cut, paste (main.js) ; le reste au navigateur
  }

  if (clavier.preset === "zqsd") {
    if (lettre in ZQSD_BOUGER) return stop(), aller(bouger(app.rs, app.curseur, ...FLECHES[ZQSD_BOUGER[lettre]], false), e.shiftKey);
    if (lettre) return stop(), ZQSD[lettre] && faire(ZQSD[lettre], e, r);
    if (k === "Enter") return stop(), saisie.commencer("");
  }
  if (k in FLECHES) return stop(), aller(bouger(app.rs, app.curseur, ...FLECHES[k], false), e.shiftKey);
  if (k === "Tab") return stop(), aller(tabuler(app.rs, app.curseur, e.shiftKey ? -1 : 1));
  if (k === "Enter") return stop(), aller(bouger(app.rs, app.curseur, 0, e.shiftKey ? -1 : 1, false));
  if (k === "Home") return stop(), aller(debutLigne(app.rs, app.curseur.r), e.shiftKey);
  if (k === "End") return stop(), aller(finLigne(app.rs, app.curseur.r), e.shiftKey);
  if (k === "Escape") return aller(app.curseur);
  if (k === "F2") return stop(), saisie.commencer(null);
  if (k === "Delete" || k === "Backspace") return stop(), muter(ed.viderSel);
  if (k === " ") return stop(), !e.repeat && basculerLecture();
  if (k.length === 1 && !e.repeat) {
    stop();
    saisie.commencer(k);
  }
}
