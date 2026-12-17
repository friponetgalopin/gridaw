// @ts-check
// Ce que font les touches d'édition sur les cases. Chaque fonction modifie le projet en place et renvoie le
// message de la barre d'état ; main.js photographie le projet avant pour annuler.
// x = { projet, rs, sel, curseur } (voir selection.js).

import {
  MAX_PARTIES,
  ONDES,
  PARAMS,
  borner,
  couper,
  defusionner,
  estVide,
  extraire,
  fenteA,
  fentes,
  fusionner,
  lireValeur,
  remplacer,
  reunir,
  sonA,
  splitter,
  texteValeur,
  vider,
} from "./modele.js";
import { centre, colonnes, fentesDans } from "./selection.js";

/** Lignes sélectionnées. */
export const lignesSel = (x) => x.rs.slice(x.sel.r0, x.sel.r1 + 1).filter((r) => r.param !== "resume");
const genre = (param) => PARAMS[param].genre;
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function poser(ligne, f, v) {
  ligne.cases[f.ci].p[f.pi].v = v;
}

/** Un nouveau son (une onde posée dans une case vide, ou une note là où rien ne joue) reprend l'onde et le volume
 *  du son précédent de la piste. ecrit : la ligne où l'on vient d'écrire, qui ne bouge pas. */
function completer(piste, debut, fin, pas, ecrit) {
  for (const param of ["onde", "volume"]) {
    const ligne = piste.lignes[param];
    if (!ligne || param === ecrit) continue;
    if (fentes(ligne).some((f) => f.v !== null && f.fin > debut && f.debut < fin)) continue;
    const avant = fentes(ligne).filter((f) => f.v !== null && f.fin <= debut);
    const v = avant.length ? avant[avant.length - 1].v : PARAMS[param].defaut;
    remplacer(ligne, debut, [{ l: fin - debut, p: [{ v, w: 1 }] }], pas);
  }
}

/** Des notes collées là où rien ne joue créent leur son, comme une note tapée. */
export function sonsPourNotes(piste, cases, debut, pas) {
  let d = debut;
  for (const k of cases) {
    if (d >= pas) break;
    if (!estVide(k) && !sonA(piste, d + k.l / 2)) completer(piste, d, Math.min(d + k.l, pas), pas, "note");
    d += k.l;
  }
}

/** Écrit une valeur tapée dans la partie du curseur, ou dans toute la sélection (Ctrl+Entrée). */
export function ecrire(x, texte, partout) {
  const r = x.rs[x.curseur.r];
  const lu = lireValeur(r.param, texte, x.projet.samples.map((s) => s.nom));
  if ("erreur" in lu) return lu.erreur;
  const cibles = partout
    ? lignesSel(x).filter((l) => genre(l.param) === genre(r.param))
    : [r];
  let n = 0;
  for (const l of cibles) {
    const fs = partout ? fentesDans(l.ligne, x.sel) : [fenteA(l.ligne, x.curseur.t)];
    for (const f of fs.reverse()) {
      const nouveau = l.param === "onde" ? estVide(l.ligne.cases[f.ci]) : l.param === "note" && !sonA(l.piste, centre(f));
      poser(l.ligne, f, lu.v);
      if (nouveau) completer(l.piste, f.caseDebut, f.caseFin, x.projet.pas, l.param);
      n++;
    }
  }
  return `${texteValeur(r.param, lu.v)} écrit${n > 1 ? ` dans ${n} parties` : ""}.`;
}

/** Suppr : vide les parties sélectionnées ; sur des colonnes entières, la case est coupée (une note raccourcit). */
export function viderSel(x) {
  const [c0, c1] = colonnes(x.sel);
  const entieres = Math.abs(x.sel.lo - c0) < 1e-9 && Math.abs(x.sel.hi - c1) < 1e-9;
  let n = 0;
  for (const r of lignesSel(x)) {
    if (entieres) vider(r.ligne, c0, c1);
    else for (const f of fentesDans(r.ligne, x.sel)) poser(r.ligne, f, null);
    n++;
  }
  return n ? "Vidé." : "Cette ligne montre ce que jouent les pistes du groupe : vide leurs cases.";
}

/** Alt+↑/↓ : monte ou baisse les valeurs posées (demi-ton ou dizaine ; avec Maj, octave ou unité) ; sur l'onde,
 *  passe à l'onde suivante (puis aux samples). Les parties vides restent vides, sauf une case d'onde seule sous le
 *  curseur : elle reçoit l'onde du son d'avant, comme sur une boîte à rythmes. */
export function incrementer(x, sens, maj) {
  let n = 0;
  let dernier = null;
  const ondes = [...ONDES.map((o) => o.id), ...x.projet.samples.map((s) => s.nom)];
  for (const r of lignesSel(x)) {
    const def = PARAMS[r.param];
    for (const f of fentesDans(r.ligne, x.sel)) {
      let v = f.v;
      if (v === null && r.param === "onde" && x.sel.seule) {
        const avant = fentes(r.ligne).filter((g) => g.v !== null && g.fin <= f.debut);
        v = avant.length ? avant[avant.length - 1].v : PARAMS.onde.defaut;
        if (estVide(r.ligne.cases[f.ci])) completer(r.piste, f.caseDebut, f.caseFin, x.projet.pas, "onde");
      } else if (v === null) continue;
      else if (def.genre === "onde") {
        v = ondes[(ondes.indexOf(v) + sens + ondes.length) % ondes.length];
      } else {
        v = borner(v + sens * (maj ? def.pasMaj : def.pas), def.min, def.max);
      }
      poser(r.ligne, f, v);
      dernier = texteValeur(r.param, v);
      n++;
    }
  }
  return n ? (n === 1 ? `${dernier}.` : `${pluriel(n, "valeur")} modifiées.`) : "Rien à monter ou baisser ici.";
}

/** Alt+S : coupe chaque partie sélectionnée en deux. */
export function splitterSel(x) {
  let n = 0;
  for (const r of lignesSel(x)) {
    for (const f of fentesDans(r.ligne, x.sel).reverse()) if (splitter(r.ligne, f.ci, f.pi)) n++;
  }
  if (!n) return `Impossible de couper plus fin : ${MAX_PARTIES} parties par case au plus.`;
  return `${pluriel(n, "partie")} coupée${n > 1 ? "s" : ""} en deux. Écris une autre valeur dans la nouvelle partie.`;
}

/** Alt+F : fusionne les cases sélectionnées ; sur une seule case, défait la fusion ou réunit ses parties. */
export function fusionnerSel(x) {
  const [c0, c1] = colonnes(x.sel);
  let message = "";
  for (const r of lignesSel(x)) {
    const cases = new Set(fentes(r.ligne).filter((f) => f.fin > c0 && f.debut < c1).map((f) => f.ci));
    if (cases.size > 1) {
      fusionner(r.ligne, c0, c1);
      message = `Fusionné sur ${pluriel(c1 - c0, "colonne")}.`;
    } else {
      const ci = [...cases][0];
      const k = r.ligne.cases[ci];
      if (k.l > 1) {
        defusionner(r.ligne, ci);
        message = "Fusion défaite : une case par colonne.";
      } else if (k.p.length > 1) {
        reunir(r.ligne, ci);
        message = "Parties réunies en une seule.";
      } else if (!message) {
        message = "Sélectionne au moins deux cases à fusionner (Maj+→), puis Alt+F.";
      }
    }
  }
  return message;
}

/** Alt+R : recopie la première case de chaque ligne sur la droite de la sélection. */
export function recopierDroite(x) {
  const [c0, c1] = colonnes(x.sel);
  let n = 0;
  for (const r of lignesSel(x)) {
    couper(r.ligne, c0);
    const source = fentes(r.ligne).find((f) => Math.abs(f.caseDebut - c0) < 1e-9);
    const modele = structuredClone(r.ligne.cases[source.ci]);
    for (let c = c0 + modele.l; c < c1; c += modele.l) {
      remplacer(r.ligne, c, [modele.l > c1 - c ? decouper(modele, c1 - c) : modele], x.projet.pas);
      n++;
    }
  }
  return n ? "Recopié vers la droite." : "Sélectionne aussi les cases à droite à remplir (Maj+→), puis Alt+R.";
}

function decouper(k, l) {
  const ligne = { mode: "glisse", cases: [structuredClone(k)] };
  couper(ligne, l);
  return ligne.cases[0];
}

/** Alt+D : recopie la ligne du haut de la sélection dans les lignes en dessous du même genre. */
export function recopierBas(x) {
  const [c0, c1] = colonnes(x.sel);
  const [haut, ...autres] = lignesSel(x);
  const cases = extraire(haut.ligne, c0, c1);
  let n = 0;
  for (const r of autres) {
    if (genre(r.param) !== genre(haut.param)) continue;
    remplacer(r.ligne, c0, cases, x.projet.pas);
    n++;
  }
  return n
    ? `Recopié vers le bas sur ${pluriel(n, "ligne")}.`
    : `Sélectionne des lignes du même genre (${PARAMS[haut.param].nom}) en dessous.`;
}

/** Alt+M : passe la courbe des lignes sélectionnées de glissée à escalier, et retour. */
export function basculerMode(x) {
  const vues = new Set();
  let dernier = "";
  for (const r of lignesSel(x)) {
    if (genre(r.param) === "onde" || vues.has(r.ligne)) continue;
    vues.add(r.ligne);
    r.ligne.mode = r.ligne.mode === "glisse" ? "escalier" : "glisse";
    dernier = `${PARAMS[r.param].nom} : ${r.ligne.mode === "glisse" ? "courbe glissée" : "escalier"}.`;
  }
  return dernier || "L'onde change toujours d'un coup.";
}

/** Alt+←/→ : décale d'une colonne le contenu des colonnes sélectionnées ; il écrase la colonne où il arrive et
 *  laisse vide celle qu'il quitte. Renvoie le message ; la sélection suit (clavier.js). */
export function decaler(x, d) {
  const [c0, c1] = colonnes(x.sel);
  if (c0 + d < 0 || c1 + d > x.projet.pas) return d < 0 ? "Déjà contre la première colonne." : "Déjà contre la dernière colonne.";
  const lignes = lignesSel(x);
  for (const r of lignes) {
    const bloc = extraire(r.ligne, c0, c1);
    vider(r.ligne, c0, c1);
    remplacer(r.ligne, c0 + d, bloc, x.projet.pas);
  }
  return lignes.length ? `Décalé d'une colonne vers la ${d < 0 ? "gauche" : "droite"}.` : "Cette ligne montre ce que jouent les pistes du groupe : décale leurs cases.";
}
