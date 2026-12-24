// @ts-check
// Point d'entrée : l'état de la feuille, l'historique, le dessin, la souris et le presse-papiers.
// Les touches sont dans clavier.js, la saisie dans une case dans saisie.js, les boutons dans commandes.js.

import { Lecteur } from "./audio.js";
import { gererTouche } from "./clavier.js";
import { ouvrirAccueil } from "./commandes.js"; // boutons et réglages, branchés au chargement
import { viderSel } from "./edition.js";
import { PARAMS, fenteA, nouveauProjet, texteValeur } from "./modele.js";
import { membresDe } from "./groupes.js";
import { dessinerPanneau } from "./panneau.js";
import { decoder, encoder, lireLocal, sauverLocal } from "./partage.js";
import { coller, collerTexte, copier } from "./presse.js";
import { dessinerFeuille } from "./rendu.js";
import { manquants, preparer } from "./samples.js";
import { Saisie } from "./saisie.js";
import { rangs, selection } from "./selection.js";
import { Tuto } from "./tuto.js";
import { avecTouches } from "./touches.js";

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const feuille = $("feuille");
const cadre = $("cadre");

export const app = {
  projet: nouveauProjet(),
  curseur: { r: 0, t: 0.5 },
  ancre: { r: 0, t: 0.5 },
  presse: null,
  passe: [],
  futur: [],
  rs: [],
  parRang: [],
};

export const lecteur = new Lecteur(() => app.projet);

/** Contexte passé aux fonctions d'édition. */
export const contexte = () => ({
  projet: app.projet,
  rs: app.rs,
  sel: selection(app.rs, app.ancre, app.curseur),
  curseur: app.curseur,
});

// ——— barre d'état ———

let minuteurMessage = 0;
export function dire(message, erreur = false) {
  const m = $("message");
  m.replaceChildren(avecTouches(message));
  m.classList.toggle("erreur", erreur);
  clearTimeout(minuteurMessage);
  minuteurMessage = window.setTimeout(() => (m.textContent = ""), 9000);
}
export function mode(texte) {
  $("mode").textContent = texte || (lecteur.joue ? "Lecture" : "Prêt");
}

// ——— historique et changements ———

const photo = () => ({ projet: JSON.stringify(app.projet), curseur: { ...app.curseur }, ancre: { ...app.ancre } });

/** Applique une modification : photo avant (pour annuler), redessin, sauvegarde, son.
 *  suite : prolonge la modification précédente (touche maintenue), sans nouvelle étape d'annulation. */
export function muter(fn, suite = false) {
  const avant = photo();
  const objet = app.projet;
  const message = fn(contexte());
  // une feuille remplacée par une identique (tutoriel sur une feuille neuve) : les lignes affichées sont à refaire
  if (app.projet !== objet || JSON.stringify(app.projet) !== avant.projet) {
    if (!suite || !app.passe.length) app.passe.push(avant);
    if (app.passe.length > 300) app.passe.shift();
    app.futur = [];
    changement();
  }
  if (message) dire(message, /impossible|n'est pas|refus|ne se colle|au plus|Rien|Sélectionne/i.test(message));
}

function restaurer(depuis, vers, mot) {
  if (!depuis.length) return dire(`Rien à ${mot === "Annulé" ? "annuler" : "rétablir"}.`);
  vers.push(photo());
  const p = depuis.pop();
  app.projet = JSON.parse(p.projet);
  app.curseur = p.curseur;
  app.ancre = p.ancre;
  changement();
  dire(`${mot}.`);
}
export const annuler = () => restaurer(app.passe, app.futur, "Annulé");
export const retablir = () => restaurer(app.futur, app.passe, "Rétabli");

let minuteurSauvegarde = 0;
let signales = ""; // les sons importés absents déjà signalés : le message ne revient qu'au changement
let redessin = 0;
export function changement() {
  app.rs = rangs(app.projet);
  const n = app.rs.length - 1;
  for (const pos of [app.curseur, app.ancre]) {
    pos.r = Math.min(pos.r, n);
    const f = fenteA(app.rs[pos.r].ligne, pos.t); // recentré dans sa partie après une découpe
    pos.t = (f.debut + f.fin) / 2;
  }
  redessiner();
  lecteur.regler();
  // le son d'un sample nouveau (ou venu d'un lien) se calcule en tâche de fond ; ses cases se redessinent après
  preparer(app.projet).then((neuf) => {
    if (neuf) dessiner();
    const absents = manquants(app.projet).map((s) => `${s.nom} (${s.fichier})`).join(", ");
    if (absents && absents !== signales) dire(`Sons importés absents de ce navigateur : ${absents}. Ils restent muets ; le fichier .gdw qui les contient les apporte (Ctrl+O).`, true);
    signales = absents;
  });
  tuto.verifier(app.projet);
  clearTimeout(minuteurSauvegarde);
  minuteurSauvegarde = window.setTimeout(sauver, 250);
}

/** Redessine la feuille à l'image suivante. Une touche maintenue (ou la molette) envoie plus d'événements que
 *  d'images : un seul redessin par image. */
export function redessiner() {
  if (redessin) return;
  redessin = requestAnimationFrame(() => {
    redessin = 0;
    dessiner();
  });
}

async function sauver() {
  sauverLocal(app.projet);
  try {
    history.replaceState(null, "", `#${await encoder(app.projet)}`);
  } catch {
    // navigateur sans CompressionStream : la sauvegarde locale suffit
  }
}

// ——— dessin ———

function dessiner() {
  app.parRang = dessinerFeuille(feuille, app.projet);
  /** @type {HTMLInputElement} */ ($("tempo")).value = String(app.projet.tempo).replace(".", ",");
  /** @type {HTMLInputElement} */ ($("longueur")).value = String(app.projet.pas);
  /** @type {HTMLInputElement} */ ($("temps")).value = String(app.projet.temps);
  marquer(true);
}

/** Met à jour curseur, sélection, barre de formule, panneau et statistiques. */
/** Dessine tout de suite si un redessin attend (avant de poser la case de saisie sur la grille). */
export function rafraichir() {
  if (!redessin) return;
  cancelAnimationFrame(redessin);
  redessin = 0;
  dessiner();
}

export function marquer(majPiste = false) {
  if (redessin) return; // la feuille va être redessinée, et marquée, à l'image suivante
  const sel = selection(app.rs, app.ancre, app.curseur);
  let actif = null;
  app.parRang.forEach((elements, r) => {
    for (const p of elements) {
      const c = (Number(p.dataset.debut) + Number(p.dataset.fin)) / 2;
      const dedans = r >= sel.r0 && r <= sel.r1 && c > sel.lo && c < sel.hi;
      const ici = r === app.curseur.r && app.curseur.t >= Number(p.dataset.debut) - 1e-9 && app.curseur.t < Number(p.dataset.fin) - 1e-9;
      p.classList.toggle("sel", dedans && !sel.seule);
      p.classList.toggle("curseur", ici);
      p.setAttribute("aria-selected", String(dedans));
      if (ici) actif = p;
    }
  });
  if (actif) {
    feuille.setAttribute("aria-activedescendant", actif.id);
    actif.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  const r = app.rs[app.curseur.r];
  const f = fenteA(r.ligne, app.curseur.t);
  $("adresse").textContent = adresse(sel);
  $("contenu").textContent =
    r.param === "resume" ? membresDe(app.projet, r.piste).map((p) => p.nom).join(", ") : texteValeur(r.param, f.v);
  $("stats").textContent = statistiques(sel);
  dessinerPanneau($("son"), $("piste"), app.projet, r, app.curseur.t, majPiste);
}

function nomCase(r, t) {
  const x = app.rs[r];
  const f = fenteA(x.ligne, t);
  const n = x.ligne.cases[f.ci].p.length;
  return `${x.piste.nom}!${PARAMS[x.param].nom} ${Math.floor(f.debut) + 1}${n > 1 ? `.${f.pi + 1}` : ""}`;
}

function adresse(sel) {
  if (sel.seule) return nomCase(app.curseur.r, app.curseur.t);
  if (sel.r0 === sel.r1) return `${nomCase(sel.r0, sel.lo + 1e-6)}:${nomCase(sel.r0, sel.hi - 1e-6).split(" ").pop()}`;
  return `${nomCase(sel.r0, sel.lo + 1e-6)} : ${nomCase(sel.r1, sel.hi - 1e-6)}`;
}

/** Comme la barre d'état d'Excel : moyenne, nombre et somme des valeurs sélectionnées. */
function statistiques(sel) {
  const nombres = [];
  let n = 0;
  for (const x of app.rs.slice(sel.r0, sel.r1 + 1)) {
    for (const p of app.parRang[app.rs.indexOf(x)]) {
      const c = (Number(p.dataset.debut) + Number(p.dataset.fin)) / 2;
      if (c <= sel.lo || c >= sel.hi) continue;
      const f = fenteA(x.ligne, c);
      if (f.v === null) continue;
      n++;
      if (PARAMS[x.param].genre === "nombre") nombres.push(...[f.v].flat());
    }
  }
  if (sel.seule || !n) return "";
  if (!nombres.length) return `Nb : ${n}`;
  const somme = nombres.reduce((a, b) => a + b, 0);
  return `Moyenne : ${Math.round((somme / nombres.length) * 10) / 10}   Nb : ${n}   Somme : ${somme}`;
}

// ——— tutoriel et saisie ———

export const saisie = new Saisie(cadre, feuille);
export const tuto = new Tuto($("tuto"), {
  remplacer: (projet) => {
    muter(() => {
      app.projet = projet;
      app.curseur = { r: 0, t: 0.5 };
      app.ancre = { r: 0, t: 0.5 };
      return "";
    });
    feuille.focus();
  },
  renommer: (ip, nom) => {
    const piste = app.projet.pistes[ip];
    if (piste && /^(Piste \d+|Groupe \d+|S\d+)$/.test(piste.nom)) {
      piste.nom = nom;
      changement();
    }
  },
});

// ——— souris ———

let glisse = false;
function partieSous(e) {
  const p = /** @type {HTMLElement | null} */ (e.target instanceof Element ? e.target.closest(".partie") : null);
  return p ? { r: Number(p.dataset.r), t: (Number(p.dataset.debut) + Number(p.dataset.fin)) / 2 } : null;
}
feuille.addEventListener("mousedown", (e) => {
  const pos = partieSous(e);
  if (!pos || e.button !== 0) return;
  e.preventDefault();
  saisie.valider();
  app.curseur = pos;
  if (!e.shiftKey) app.ancre = { ...pos };
  glisse = true;
  feuille.focus();
  marquer();
});
feuille.addEventListener("mousemove", (e) => {
  const pos = glisse && partieSous(e);
  if (!pos || (pos.r === app.curseur.r && pos.t === app.curseur.t)) return;
  app.curseur = pos;
  marquer();
});
window.addEventListener("mouseup", () => (glisse = false));
feuille.addEventListener("dblclick", (e) => {
  if (partieSous(e)) saisie.commencer(null);
});

// ——— presse-papiers (événements natifs : Ctrl+C, Ctrl+X, Ctrl+V, et les menus du navigateur) ———

const dansFeuille = () => document.activeElement === feuille;
document.addEventListener("copy", (e) => {
  if (!dansFeuille()) return;
  e.preventDefault();
  app.presse = copier(contexte());
  e.clipboardData?.setData("text/plain", app.presse.texte);
  const { lignes, largeur } = app.presse.bloc;
  dire(`Copié : ${lignes.length} ligne${lignes.length > 1 ? "s" : ""} × ${largeur} colonne${largeur > 1 ? "s" : ""}. Ctrl+V pour coller.`);
  tuto.signaler("copie");
});
document.addEventListener("cut", (e) => {
  if (!dansFeuille()) return;
  e.preventDefault();
  app.presse = copier(contexte());
  e.clipboardData?.setData("text/plain", app.presse.texte);
  muter((x) => (viderSel(x), "Coupé. Ctrl+V pour coller ailleurs."));
});
document.addEventListener("paste", (e) => {
  if (!dansFeuille()) return;
  e.preventDefault();
  const texte = e.clipboardData?.getData("text/plain") ?? "";
  if (app.presse && texte.replace(/\r/g, "") === app.presse.texte) muter((x) => coller(x, app.presse));
  else if (texte.trim()) muter((x) => collerTexte(x, texte));
  else dire("Rien à coller : copie d'abord des cases (Ctrl+C).", true);
});

document.addEventListener("keydown", (e) => gererTouche(e));

// ——— démarrage ———

async function demarrer() {
  const local = lireLocal();
  let message = "";
  if (location.hash.length > 1) {
    try {
      const partage = await decoder(location.hash.slice(1));
      if (local && JSON.stringify(local) !== JSON.stringify(partage)) {
        app.passe.push({ projet: JSON.stringify(local), curseur: { r: 0, t: 0.5 }, ancre: { r: 0, t: 0.5 } });
        message = "Feuille partagée ouverte. Ta feuille précédente : Ctrl+Z.";
      }
      app.projet = partage;
    } catch {
      if (local) app.projet = local;
      message = "Ce lien est incomplet ou abîmé : la feuille enregistrée sur cet appareil est ouverte à la place.";
    }
  } else if (local) {
    app.projet = local;
  }
  changement();
  feuille.focus();
  tuto.reprendre();
  if (message) dire(message, message.startsWith("Ce lien"));
  else if (!tuto.ouvert) dire("Prêt. Le menu ⋮ donne la liste des raccourcis.");
  if (!local && location.hash.length <= 1 && !tuto.ouvert) ouvrirAccueil(); // première visite
}

demarrer();