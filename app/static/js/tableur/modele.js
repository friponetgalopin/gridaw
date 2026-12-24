// @ts-check
// Modèle de la feuille, sans DOM. Une piste a une ligne par paramètre ; une ligne est une suite de cases qui
// couvre toute la boucle (somme des longueurs = nombre de colonnes) ; une case se splitte en parties pondérées.
// Une partie tient une valeur, ou plusieurs qui glissent de son début à sa fin ; d'une partie à l'autre, ça saute.
// La ligne onde découpe les sons : une case d'onde non vide est un son, ses bords bornent toutes les courbes de la
// piste. La note est un paramètre comme les autres ; sans valeur, un son joue en C3.

/** v : une valeur, une liste (de 2 à MAX_VALEURS) qui glisse, ou null. @typedef {{ v: any, w: number }} Partie */
/** @typedef {{ l: number, p: Partie[] }} Case */
/** @typedef {{ cases: Case[] }} Ligne */
/** @typedef {{ id: string, nom: string, couleur: number, volume: number, ouverte: boolean, params: string[],
 *   lignes: Record<string, Ligne> }} Piste */
/** Un sample : ce qu'on entendait dans une zone de la feuille, figé. source garde les pistes de la zone (telles
 *  qu'au moment de l'enregistrement) pour le recalculer au chargement, au lieu de stocker l'audio dans le lien.
 * @typedef {{ nom: string, cle: string, source: { tempo: number, temps: number, pas: number, debut: number,
 *   fin: number, pistes: Piste[] } }} Sample */
/** @typedef {{ v: number, tempo: number, pas: number, temps: number, pistes: Piste[], samples: Sample[] }} Projet */

export const MAX_PARTIES = 8;
export const MAX_VALEURS = 8;
export const MAX_COLONNES = 512;
export const MIN_TEMPO = 20;
export const MAX_TEMPO = 240;
/** Un tempo est gardé au centième (33,33). */
export const arrondirTempo = (t) => Math.round(t * 100) / 100;
export const MAX_SAMPLES = 16;
export const PALETTE = 8; // nombre de couleurs de piste (définies dans les tokens CSS)

export const ONDES = [
  { id: "sin", nom: "sine" },
  { id: "tri", nom: "triangle" },
  { id: "car", nom: "square" },
  { id: "sci", nom: "saw" },
  { id: "bru", nom: "noise" },
];

// genre : note (entier MIDI), onde (identifiant), nombre (borné). defaut : valeur neutre d'une case vide.
// pas : ce que fait Alt+↑/↓ ; pasMaj : avec Maj (l'octave pour une note, l'unité pour un nombre).
// menu : la touche qui l'ajoute dans le menu Alt+P. Les noms sont ceux des producteurs, en anglais.
export const PARAMS = {
  onde: { nom: "onde", genre: "onde", obligatoire: true, defaut: "tri" },
  note: { nom: "note", menu: "n", genre: "note", defaut: 48, min: 12, max: 119, pas: 1, pasMaj: 12 },
  // start : où lire un sample, en colonnes du sample (1 = son début), décimales permises ; chaque partie posée y
  // fait sauter la lecture à son début (courbes.js, lectures)
  start: { nom: "start", menu: "t", genre: "nombre", defaut: 1, min: 1, max: 512, pas: 1, pasMaj: 0.25, decimales: true },
  volume: { nom: "volume", menu: "v", genre: "nombre", defaut: 50, min: 0, max: 100, pas: 10, pasMaj: 1 },
  // unison : cinq voix désaccordées (±50 cents à 100) et ouvertes en stéréo ; vibrato : un cycle par colonne, ±1
  // demi-ton à 100. Les deux touchent chaque voix : pas sur un groupe.
  unisson: { nom: "unison", menu: "u", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  vibrato: { nom: "vibrato", menu: "i", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  filtre: { nom: "lowpass", menu: "l", genre: "nombre", defaut: 100, min: 0, max: 100, pas: 10, pasMaj: 1 },
  passehaut: { nom: "highpass", menu: "h", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  resonance: { nom: "resonance", menu: "q", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  pan: { nom: "pan", menu: "p", genre: "nombre", defaut: 0, min: -100, max: 100, pas: 10, pasMaj: 1 },
  // sidechain : le volume plonge à chaque temps et remonte, comme sous un kick
  pompe: { nom: "sidechain", menu: "s", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  distorsion: { nom: "distortion", menu: "d", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  crush: { nom: "bitcrush", menu: "c", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  reverb: { nom: "reverb", menu: "r", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  echo: { nom: "delay", menu: "e", genre: "nombre", defaut: 0, min: 0, max: 100, pas: 10, pasMaj: 1 },
  // ligne de tête d'un groupe : elle montre ce que jouent ses pistes et ne s'écrit pas
  resume: { nom: "pistes", genre: "resume" },
};
export const ORDRE = Object.keys(PARAMS).filter((p) => p !== "resume");
export const OBLIGATOIRES = ORDRE.filter((p) => PARAMS[p].obligatoire);
/** Ce qu'un groupe peut ajouter : les effets, appliqués au mélange de ses pistes. */
export const EFFETS_GROUPE = ORDRE.filter((p) => !["note", "onde", "start", "volume", "unisson", "vibrato"].includes(p));
/** Un nombre tapé ou venu d'un lien : entier, ou au millième pour un paramètre à décimales. */
export const arrondir = (def, n) => (def.decimales ? Math.round(n * 1000) / 1000 : Math.round(n));

// ——— notes ———

const NOMS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const LETTRES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SOLFEGE = { do: 0, re: 2, ré: 2, mi: 4, fa: 5, sol: 7, la: 9, si: 11 };

/** « A2 », « c#4 », « Eb3 », « sol2 » → numéro MIDI ; null si ce n'est pas une note. */
export function lireNote(texte) {
  const t = texte.trim().toLowerCase().replace("♯", "#").replace("♭", "b");
  const m = t.match(/^([a-g]|do|ré|re|mi|fa|sol|la|si)(#|b)?(\d)$/);
  if (!m) return null;
  const base = m[1].length === 1 ? LETTRES[m[1]] : SOLFEGE[m[1]];
  const midi = (Number(m[3]) + 1) * 12 + base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return midi >= PARAMS.note.min && midi <= PARAMS.note.max ? midi : null;
}

export const nomNote = (midi) => NOMS[midi % 12] + (Math.floor(midi / 12) - 1);
export const frequence = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Lit une valeur tapée pour un paramètre. Renvoie { v } ou { erreur } (message pour la personne).
 *  samples : les noms des samples du projet, qu'une onde peut aussi prendre. */
export function lireValeur(param, texte, samples = []) {
  const def = PARAMS[param];
  const t = texte.trim();
  if (def.genre === "resume") return { erreur: "Cette ligne montre ce que jouent les pistes du groupe : écris dans leurs cases." };
  const mots = t.split(/\s+/);
  if (mots.length > 1) {
    if (def.genre === "onde") return { erreur: "Une seule onde par partie : splitte la case (Alt+S) pour en changer en cours de son." };
    if (mots.length > MAX_VALEURS) return { erreur: `${MAX_VALEURS} valeurs au plus dans une partie : splitte la case (Alt+S).` };
    const lus = mots.map((m) => lireValeur(param, m));
    return lus.find((x) => "erreur" in x) ?? { v: lus.map((x) => x.v) };
  }
  if (def.genre === "note") {
    const v = lireNote(t);
    return v === null
      ? { erreur: `« ${t} » n'est pas une note. Écris une lettre de A à G puis l'octave, comme A2 ou C#4.` }
      : { v };
  }
  if (def.genre === "onde") {
    const bas = t.toLowerCase();
    const sample = samples.find((n) => n.toLowerCase() === bas);
    if (sample) return { v: sample };
    const o = ONDES.find((x) => x.id === bas || x.nom.startsWith(bas));
    const noms = ONDES.map((x) => x.nom).join(", ");
    return o && bas ? { v: o.id } : { erreur: `« ${t} » n'est pas une onde. Tape ${noms}${samples.length ? `, ou un sample : ${samples.join(", ")}` : ""}.` };
  }
  const n = Number(t.replace(",", "."));
  if (t === "" || !Number.isFinite(n)) {
    return { erreur: `« ${t} » n'est pas un nombre. ${def.nom} : de ${def.min} à ${def.max}.` };
  }
  return { v: borner(arrondir(def, n), def.min, def.max) };
}

export const borner = (x, a, b) => Math.min(b, Math.max(a, x));

/** Texte affiché dans une case. */
export function texteValeur(param, v) {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map((x) => texteValeur(param, x)).join(" ");
  const genre = PARAMS[param].genre;
  if (genre === "note") return nomNote(v);
  if (genre === "onde") return ONDES.find((o) => o.id === v)?.nom ?? v; // sinon, le nom d'un sample
  return String(v).replace(".", ","); // 2,5 : la virgule française, relue par lireValeur
}

// ——— création ———

export const caseVide = (l = 1) => ({ l, p: [{ v: null, w: 1 }] });
export const ligneVide = (pas) => ({ cases: Array.from({ length: pas }, () => caseVide()) });

/** @param {Projet} projet */
export function nouvellePiste(projet, nom) {
  const prises = projet.pistes.map((p) => p.couleur);
  const libre = [...Array(PALETTE).keys()].find((c) => !prises.includes(c));
  const n = projet.pistes.length + 1;
  /** @type {Piste} */
  const piste = {
    id: idLibre(projet),
    nom: nom || `Piste ${n}`,
    couleur: libre ?? projet.pistes.length % PALETTE,
    volume: 80,
    ouverte: true,
    params: ["onde"], // le reste s'ajoute (Alt+P), note comprise
    lignes: {},
  };
  for (const p of piste.params) piste.lignes[p] = ligneVide(projet.pas);
  return piste;
}

function idLibre(projet) {
  let i = 1;
  while (projet.pistes.some((p) => p.id === `p${i}`)) i++;
  return `p${i}`;
}

/** @returns {Projet} */
export function nouveauProjet() {
  const projet = { v: 5, tempo: 112, pas: 16, temps: 4, pistes: [], samples: [] };
  projet.pistes.push(nouvellePiste(projet)); // une piste vide : le tutoriel part de rien
  return projet;
}

export function ajouterParam(projet, piste, param) {
  if (piste.params.includes(param)) return;
  piste.lignes[param] = ligneVide(projet.pas);
  piste.params = ORDRE.filter((p) => piste.params.includes(p) || p === param);
}

// ——— cases et parties ———

const somme = (parts) => parts.reduce((s, x) => s + x.w, 0);
const normaliser = (parts) => {
  const s = somme(parts);
  return parts.map((x) => ({ v: x.v, w: x.w / s }));
};
export const estVide = (k) => k.p.every((x) => x.v === null);
export const premiere = (v) => (Array.isArray(v) ? v[0] : v);
export const derniere = (v) => (Array.isArray(v) ? v[v.length - 1] : v);

/** Valeur d'une partie à la position x (0 à son début, 1 à sa fin) : en ligne droite d'un point au suivant. */
export function valeurA(v, x) {
  if (!Array.isArray(v)) return v;
  const y = borner(x, 0, 1) * (v.length - 1);
  const i = Math.min(v.length - 2, Math.floor(y));
  return v[i] + (v[i + 1] - v[i]) * (y - i);
}

/** Le morceau [x0, x1] d'une valeur qui glisse, en autant de points qu'il en couvre (deux au moins) : couper
 *  une partie ne change pas ce qu'on entend. */
export function troncon(v, x0, x1) {
  if (!Array.isArray(v)) return v;
  const n = Math.max(2, Math.round((v.length - 1) * (x1 - x0)) + 1);
  return Array.from({ length: n }, (_, i) => Math.round(valeurA(v, x0 + ((x1 - x0) * i) / (n - 1))));
}

/** Les fentes d'une ligne : une par partie, avec ses bords en colonnes (fractionnaires). */
export function fentes(ligne) {
  const out = [];
  let debut = 0;
  ligne.cases.forEach((k, ci) => {
    const s = somme(k.p);
    let x = debut;
    k.p.forEach((part, pi) => {
      const fin = x + (part.w / s) * k.l;
      out.push({ debut: x, fin, ci, pi, v: part.v, caseDebut: debut, caseFin: debut + k.l });
      x = fin;
    });
    debut += k.l;
  });
  return out;
}

export const fenteA = (ligne, t) => {
  const fs = fentes(ligne);
  return fs.find((f) => t >= f.debut - 1e-9 && t < f.fin - 1e-9) ?? fs[fs.length - 1];
};

export function debutCase(ligne, ci) {
  let d = 0;
  for (let i = 0; i < ci; i++) d += ligne.cases[i].l;
  return d;
}

/** Coupe la case qui chevauche la colonne c en deux cases ; chaque partie garde sa place dans le temps. */
export function couper(ligne, c) {
  let debut = 0;
  for (let i = 0; i < ligne.cases.length; i++) {
    const k = ligne.cases[i];
    const fin = debut + k.l;
    if (c <= debut) return;
    if (c < fin) {
      ligne.cases.splice(i, 1, morceau(k, debut, debut, c), morceau(k, debut, c, fin));
      return;
    }
    debut = fin;
  }
}

function morceau(k, debut, a, b) {
  const s = somme(k.p);
  const p = [];
  let x = debut;
  for (const part of k.p) {
    const pa = x;
    x += (part.w / s) * k.l;
    const recouvre = Math.min(b, x) - Math.max(a, pa);
    const pos = (t) => (t - pa) / (x - pa);
    if (recouvre > 1e-9) p.push({ v: troncon(part.v, pos(Math.max(a, pa)), pos(Math.min(b, x))), w: recouvre });
  }
  return { l: b - a, p: normaliser(p) };
}

/** Index des cases entières comprises entre les colonnes c0 et c1, après découpe. */
function plage(ligne, c0, c1) {
  couper(ligne, c0);
  couper(ligne, c1);
  let debut = 0;
  let i0 = -1;
  let i1 = -1;
  ligne.cases.forEach((k, i) => {
    if (debut === c0) i0 = i;
    debut += k.l;
    if (debut === c1) i1 = i + 1;
  });
  return [i0, i1];
}

/** Copie profonde des cases entre c0 et c1. */
export function extraire(ligne, c0, c1) {
  const copie = structuredClone(ligne);
  const [i0, i1] = plage(copie, c0, c1);
  return copie.cases.slice(i0, i1);
}

/** Remplace les colonnes c0… par les cases données (tronquées au bord de la boucle). */
export function remplacer(ligne, c0, cases, pas) {
  let l = 0;
  const gardees = [];
  for (const k of cases) {
    if (c0 + l >= pas) break;
    const reste = pas - c0 - l;
    gardees.push(k.l > reste ? morceau(k, 0, 0, reste) : structuredClone(k));
    l += Math.min(k.l, reste);
  }
  const [i0, i1] = plage(ligne, c0, c0 + l);
  ligne.cases.splice(i0, i1 - i0, ...gardees);
}

export function vider(ligne, c0, c1) {
  const [i0, i1] = plage(ligne, c0, c1);
  for (let i = i0; i < i1; i++) ligne.cases[i] = caseVide(ligne.cases[i].l);
}

/** Fusionne les cases entre c0 et c1 en une seule : chaque partie garde sa place et sa durée, et un vide
 *  prolonge la valeur où l'on était (la première posée s'il ouvre la case) ; la feuille sonne pareil. */
export function fusionner(ligne, c0, c1) {
  const [i0, i1] = plage(ligne, c0, c1);
  const tout = ligne.cases.slice(i0, i1).flatMap((k) => k.p.map((x) => ({ v: x.v, w: (x.w / somme(k.p)) * k.l })));
  let v = premiere(tout.find((x) => x.v !== null)?.v ?? null);
  const parts = [];
  for (const x of tout) {
    v = x.v ?? derniere(v);
    const prec = parts[parts.length - 1];
    if (prec && prec.v === v) prec.w += x.w;
    else parts.push({ v, w: x.w });
  }
  ligne.cases.splice(i0, i1 - i0, { l: c1 - c0, p: normaliser(parts) });
}

/** Défait une fusion : une case par colonne, chaque partie garde sa place dans le temps. */
export function defusionner(ligne, ci) {
  const debut = debutCase(ligne, ci);
  const fin = debut + ligne.cases[ci].l;
  for (let c = debut + 1; c < fin; c++) couper(ligne, c);
}

/** Réunit les parties d'une case en une seule, qui garde la première valeur posée. */
export function reunir(ligne, ci) {
  const k = ligne.cases[ci];
  k.p = [{ v: k.p.find((x) => x.v !== null)?.v ?? null, w: 1 }];
}

/** Coupe la partie pi en deux moitiés ; une valeur qui glisse est coupée au milieu de sa pente. Renvoie false
 *  au-delà de MAX_PARTIES. */
export function splitter(ligne, ci, pi) {
  const k = ligne.cases[ci];
  if (k.p.length >= MAX_PARTIES) return false;
  const s = somme(k.p);
  const x = k.p[pi];
  k.p.splice(pi, 1, { v: troncon(x.v, 0, 0.5), w: x.w / s / 2 }, { v: troncon(x.v, 0.5, 1), w: x.w / s / 2 });
  k.p = normaliser(k.p);
  return true;
}

// ——— groupes ———

export const estGroupe = (piste) => piste.membres !== undefined;
/** La ligne de tête : celle qui porte le nom de la piste et découpe ses sons (« resume » pour un groupe). */
export const ligneTete = (piste) => (estGroupe(piste) ? "resume" : "onde");

// ——— sons ———

/** Les sons d'une piste : les cases non vides de sa ligne onde. Un groupe : toute la boucle, un seul « son »
 *  qui borne les courbes de ses effets. */
export function sons(piste) {
  if (estGroupe(piste)) {
    const l = piste.lignes[piste.params[0]];
    return l ? [{ debut: 0, fin: l.cases.reduce((n, k) => n + k.l, 0), ci: -1 }] : [];
  }
  const out = [];
  let debut = 0;
  piste.lignes.onde.cases.forEach((k, ci) => {
    if (!estVide(k)) out.push({ debut, fin: debut + k.l, ci });
    debut += k.l;
  });
  return out;
}

export const sonA = (piste, t) => sons(piste).find((s) => t >= s.debut && t < s.fin) ?? null;


/** Change le nombre de colonnes : ajoute des cases vides ou tronque. */
export function changerLongueur(projet, pas) {
  for (const piste of projet.pistes) {
    for (const p of piste.params) {
      const ligne = piste.lignes[p];
      if (pas > projet.pas) {
        for (let i = projet.pas; i < pas; i++) ligne.cases.push(caseVide());
      } else if (pas < projet.pas) {
        // même longueur : rien à couper (plage ne trouverait pas de case en fin de ligne et en retirerait une)
        const [i0] = plage(ligne, pas, projet.pas);
        ligne.cases.splice(i0);
      }
    }
  }
  projet.pas = pas;
}
