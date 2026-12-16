// @ts-check
// Dessin de la feuille. Le DOM porte les cases (texte, icônes, sélection) ; sous chaque piste, un canvas teinte
// chaque ligne là où elle a une valeur (d'autant plus fort que la valeur est haute pour les nombres) et trace la
// courbe de chaque paramètre à travers ses valeurs.

import { evaluateur, points } from "./courbes.js";
import { PARAMS, estGroupe, fentes, ligneTete, ligneVide, sons, texteValeur } from "./modele.js";
import { arbre, audible, descendants, groupeDe } from "./groupes.js";
import { forme } from "./samples.js";

const NS = "http://www.w3.org/2000/svg";
const ONDES_DESSIN = {
  sin: "M1 6C4 -1.5 7 -1.5 11 6S18 13.5 21 6",
  tri: "M1 6L6 1L16 11L21 6",
  car: "M1 10V2H11V10H21V2",
  sci: "M1 10L11 2V10L21 2V10",
  bru: "M1 6L3 2L5 9L7 4L9 11L11 1L13 8L15 3L17 10L19 5L21 7",
};

export function iconeOnde(id) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 22 12");
  svg.setAttribute("class", "icone-onde");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ONDES_DESSIN[id]);
  svg.append(path);
  return svg;
}

function icone(d) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 12 12");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
const CHEVRON = "M2 4l4 4 4-4";
const CADENAS = "M3 5V3.5a3 3 0 0 1 6 0V5h1v6H2V5zm1.5 0h3V3.5a1.5 1.5 0 0 0-3 0z";

/** @returns {HTMLElement} */
function el(tag, cls = "", attrs = {}, texte = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (texte) e.textContent = texte;
  return e;
}

const px = (style, nom) => parseFloat(style.getPropertyValue(nom));
export const geometrie = (feuille) => {
  const s = getComputedStyle(feuille);
  // --tete est un calc() qui dépend de la profondeur de l'arbre : on mesure la case du coin
  return { tete: feuille.querySelector(".coin").getBoundingClientRect().width, col: px(s, "--col"), rang: px(s, "--rang") };
};

/** Reconstruit la feuille. Renvoie, pour chaque ligne visible, la liste de ses éléments de partie. */
export function dessinerFeuille(feuille, projet) {
  feuille.style.setProperty("--pas", String(projet.pas));
  feuille.replaceChildren();
  const entete = el("div", "entete", { role: "row" });
  const colonnes = el("div", "colonnes");
  entete.append(el("div", "coin"), colonnes);
  for (let c = 0; c < projet.pas; c++) {
    colonnes.append(el("div", `col${c % projet.temps === 0 ? " temps" : ""}`, { role: "columnheader", "data-c": c }, String(c + 1)));
  }
  feuille.append(entete);

  const parRang = [];
  const calques = [];
  // une section par suite de lignes d'une même piste : un groupe en a deux, sa tête et ses effets
  const blocs = [];
  const arbo = arbre(projet);
  // la colonne des noms s'élargit d'un cran par niveau d'arbre au-delà du premier (têtes de piste seulement)
  const niveaux = arbo.filter((x) => x.param === ligneTete(x.piste)).map((x) => x.branche.length / 3);
  document.documentElement.style.setProperty("--profondeur", String(Math.max(1, ...niveaux) - 1));
  for (const x of arbo) {
    const dernier = blocs[blocs.length - 1];
    if (dernier?.piste === x.piste) dernier.lignes.push(x);
    else blocs.push({ piste: x.piste, ip: x.ip, lignes: [x] });
  }
  for (const { piste, ip, lignes } of blocs) {
    const groupe = groupeDe(projet, piste);
    const section = el("section", `piste${estGroupe(piste) ? " groupe" : ""}${audible(projet, piste) ? "" : " eteinte"}`, {
      role: "rowgroup",
      "aria-label": groupe ? `${piste.nom}, dans ${groupe.nom}` : piste.nom,
      "data-ip": ip,
    });
    section.style.setProperty("--teinte", `var(--piste-${piste.couleur})`);
    const canvas = el("canvas", "calque", { "aria-hidden": "true" });
    section.append(canvas);
    const visibles = lignes.map((x) => x.param);
    for (const x of lignes) {
      const r = parRang.length;
      const ligne = el("div", "ligne", { role: "row", "data-r": r });
      const cs = x.param === "resume" ? ligneVide(projet.pas, x.param) : piste.lignes[x.param];
      ligne.append(tete(piste, ip, x.param, x.branche), cases(projet, piste, x.param, cs, r, (parRang[r] = [])));
      section.append(ligne);
    }
    for (const v of piste.verrous) section.append(...blocsFiges(v, visibles));
    feuille.append(section);
    calques.push({ canvas, piste, visibles });
  }
  const g = geometrie(feuille);
  for (const c of calques) dessinerCalque(c.canvas, projet, c.piste, c.visibles, g);
  return parRang;
}

/** Les branches de `tree` (« │  ├─ ») dessinées en traits continus d'une ligne à l'autre : un morceau par niveau. */
const MORCEAUX = { "│  ": "a-tronc", "├─ ": "a-branche", "└─ ": "a-fin", "   ": "a-vide" };
function branches(branche) {
  const a = el("span", "arbre", { "aria-hidden": "true" });
  for (let i = 0; i < branche.length; i += 3) a.append(el("span", MORCEAUX[branche.slice(i, i + 3)]));
  return a;
}

function tete(piste, ip, param, branche) {
  const enTete = param === ligneTete(piste);
  const t = el("div", `tete ${enTete ? "tete-note" : "tete-param"}`, { role: "rowheader" });
  if (branche) t.append(branches(branche));
  if (enTete) {
    const depli = el("button", "mini depli", {
      type: "button",
      "data-action": "deplier",
      "data-ip": ip,
      "aria-expanded": piste.ouverte,
      "aria-label": `${piste.ouverte ? "Replier" : "Déplier"} ${piste.nom}`,
    });
    depli.append(icone(CHEVRON));
    const volume = el("input", "volume-piste", {
      type: "range",
      min: 0,
      max: 100,
      value: piste.volume,
      "data-action": "volume",
      "data-ip": ip,
      "aria-label": `Volume de ${piste.nom}`,
    });
    t.append(
      depli,
      el("span", "tete-nom", {}, estGroupe(piste) ? `${piste.nom}/` : piste.nom), // « / » : un dossier, comme tree -F
      el("button", "mini", { type: "button", "data-action": "muet", "data-ip": ip, "aria-pressed": piste.muet,
        "aria-label": `Couper ${piste.nom}`, title: "Couper (Alt+M)" }, "M"),
      el("button", "mini", { type: "button", "data-action": "solo", "data-ip": ip, "aria-pressed": piste.solo,
        "aria-label": `Isoler ${piste.nom}`, title: "Isoler (Alt+S)" }, "S"),
      volume,
    );
    return t;
  }
  const def = PARAMS[param];
  t.append(el("span", "tete-nom", {}, def.nom));
  if (def.genre !== "onde") {
    const glisse = piste.lignes[param].mode === "glisse";
    t.append(el("span", "mode-courbe", { title: "Ctrl+G pour changer" }, glisse ? "glissé" : "escalier"));
  }
  if (!def.obligatoire) {
    t.append(el("button", "mini", { type: "button", "data-action": "retirer", "data-ip": ip, "data-param": param,
      "aria-label": `Retirer la ligne ${def.nom}` }, "×"));
  }
  return t;
}

/** Un sample dans sa case : sa forme (des barres de crêtes, comme un éditeur audio) puis son nom. */
function iconeSample(cretes) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 22 12");
  svg.setAttribute("class", "icone-onde");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", cretes.map((c, i) => `M${1 + i * 2} ${6 - c * 5 - 0.5}V${6 + c * 5 + 0.5}`).join(""));
  svg.append(path);
  return svg;
}

function cases(projet, piste, param, ligne, r, elements) {
  const temps = projet.temps;
  const zone = el("div", "cases");
  const genre = PARAMS[param].genre;
  const parCase = new Map();
  for (const f of fentes(ligne)) {
    if (!parCase.has(f.ci)) parCase.set(f.ci, []);
    parCase.get(f.ci).push(f);
  }
  for (const [ci, fs] of parCase) {
    const k = ligne.cases[ci];
    const vide = fs.every((f) => f.v === null);
    const fine = fs.some((f) => f.fin - f.debut < 0.75);
    const k0 = fs[0].caseDebut;
    const div = el("div", `case${k0 % temps === 0 ? " temps" : ""}${param === ligneTete(piste) && !vide ? " son" : ""}${fine ? " fine" : ""}`, {
      "data-r": r,
      "data-c": k0,
    });
    div.style.gridColumn = `${k0 + 1} / span ${k.l}`;
    for (const f of fs) {
      const p = el("div", `partie ${genre}`, {
        role: "gridcell",
        id: `c-${r}-${ci}-${f.pi}`,
        "data-r": r,
        "data-debut": f.debut,
        "data-fin": f.fin,
      });
      p.style.flexGrow = String(f.fin - f.debut);
      if (f.v !== null) {
        if (genre === "onde" && f.v in ONDES_DESSIN) p.append(iconeOnde(f.v));
        else if (genre === "onde") {
          const cretes = forme(projet, f.v);
          if (cretes) p.append(iconeSample(cretes));
          p.append(f.v);
        }
        else p.textContent = texteValeur(param, f.v);
      }
      p.setAttribute("aria-label", `${piste.nom}, ${PARAMS[param].nom}, colonne ${Math.floor(f.debut) + 1} : ${f.v === null ? "vide" : texteValeur(param, f.v)}`);
      div.append(p);
      elements.push(p);
    }
    zone.append(div);
  }
  return zone;
}

/** Un bloc figé couvre des lignes qui peuvent ne pas se suivre : un cadre par groupe de lignes voisines. */
function blocsFiges(v, visibles) {
  const out = [];
  let debut = -1;
  for (let i = 0; i <= visibles.length; i++) {
    const dedans = i < visibles.length && v.params.includes(visibles[i]);
    if (dedans && debut < 0) debut = i;
    if (!dedans && debut >= 0) {
      const b = el("div", "fige", { "aria-hidden": "true" });
      b.style.setProperty("--x", String(v.debut));
      b.style.setProperty("--l", String(v.fin - v.debut));
      b.style.setProperty("--y", String(debut));
      b.style.setProperty("--h", String(i - debut));
      b.append(icone(CADENAS));
      out.push(b);
      debut = -1;
    }
  }
  return out;
}

// ——— calque : teinte et courbes ———

const assombrir = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((x) => Math.round(x * k));
  return `rgb(${c.join(" ")})`;
};
export const couleurPiste = (projet, piste) =>
  getComputedStyle(document.documentElement)
    .getPropertyValue(audible(projet, piste) ? `--piste-${piste.couleur}` : "--piste-eteinte")
    .trim();

/** Bornes d'affichage d'une ligne : la plage du paramètre, ou les notes de la piste pour la ligne note. */
export function plage(piste, param) {
  if (param !== "note") return [PARAMS[param].min, PARAMS[param].max];
  const notes = fentes(piste.lignes.note).filter((f) => f.v !== null).map((f) => f.v);
  return notes.length ? [Math.min(...notes) - 2, Math.max(...notes) + 2] : [0, 1];
}

/** Teinte d'une ligne : unie sous une note ou une onde posée ; pour un nombre, d'autant plus forte que sa valeur
 *  (la courbe pendant un son, la valeur posée ailleurs) est haute dans sa plage. */
function teinter(ctx, projet, piste, param, i, g) {
  const def = PARAMS[param];
  if (param === "resume") {
    // ce que jouent les pistes du groupe, une bande par piste, chacune dans sa couleur
    const ms = descendants(projet, piste).filter((p) => !estGroupe(p));
    const h = (g.rang - 4) / ms.length;
    const couleur = ctx.fillStyle;
    ctx.globalAlpha = 0.7;
    ms.forEach((m, k) => {
      ctx.fillStyle = couleurPiste(projet, m);
      for (const s of sons(m)) ctx.fillRect(s.debut * g.col + 1, i * g.rang + 2 + k * h, (s.fin - s.debut) * g.col - 2, h - 1);
    });
    ctx.fillStyle = couleur;
    return;
  }
  const posees = fentes(piste.lignes[param]).filter((f) => f.v !== null);
  if (def.genre !== "nombre") {
    ctx.globalAlpha = 0.3;
    for (const f of posees) ctx.fillRect(f.debut * g.col, i * g.rang, (f.fin - f.debut) * g.col, g.rang);
    return;
  }
  const courbes = sons(piste).map((son) => ({ son, f: evaluateur(piste, param, son) }));
  for (const f of posees) {
    for (let x = f.debut * g.col; x < f.fin * g.col; x += 2) {
      const t = (x + 1) / g.col;
      const c = courbes.find((k) => t >= k.son.debut && t < k.son.fin);
      const n = ((c ? c.f(t) : f.v) - def.min) / (def.max - def.min);
      if (n <= 0) continue;
      ctx.globalAlpha = 0.1 + 0.38 * n;
      ctx.fillRect(x, i * g.rang, 2, g.rang);
    }
  }
}

function dessinerCalque(canvas, projet, piste, visibles, g) {
  const w = projet.pas * g.col;
  const dpr = Math.min(window.devicePixelRatio || 1, 32000 / w); // un canvas ne dépasse pas 32 767 px de large
  const h = visibles.length * g.rang;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  const couleur = couleurPiste(projet, piste);
  const trait = assombrir(couleur, 0.62);
  ctx.fillStyle = couleur;
  visibles.forEach((param, i) => teinter(ctx, projet, piste, param, i, g));
  ctx.globalAlpha = 1;
  for (const son of sons(piste)) {
    visibles.forEach((param, i) => {
      if (PARAMS[param].genre === "onde" || param === "resume") return;
      const pts = points(piste.lignes[param], son);
      if (!pts.length) return;
      const [min, max] = plage(piste, param);
      const y = (v) => i * g.rang + g.rang - 6 - ((v - min) / (max - min || 1)) * (g.rang - 12);
      const f = evaluateur(piste, param, son);
      ctx.strokeStyle = trait;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = son.debut * g.col + 1; x <= son.fin * g.col - 1; x += 1.5) {
        const yy = y(f(x / g.col));
        if (x === son.debut * g.col + 1) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
      ctx.fillStyle = trait;
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.t * g.col, y(p.v), 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

/** Petit tracé d'un paramètre pendant un son, pour le panneau. */
export function dessinerApercu(canvas, projet, piste, param, son) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 200;
  const h = canvas.clientHeight || 28;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  const [min, max] = plage(piste, param);
  const f = evaluateur(piste, param, son);
  const couleur = couleurPiste(projet, piste);
  ctx.fillStyle = couleur;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x++) {
    const v = f(son.debut + ((son.fin - son.debut) * x) / w) ?? min;
    ctx.lineTo(x, h - 3 - ((v - min) / (max - min || 1)) * (h - 6));
  }
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = assombrir(couleur, 0.62);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= w; x++) {
    const v = f(son.debut + ((son.fin - son.debut) * x) / w) ?? min;
    const yy = h - 3 - ((v - min) / (max - min || 1)) * (h - 6);
    if (x === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
}
