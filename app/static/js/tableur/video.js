// @ts-check
// La vidéo : chaque piste (pas les groupes) ouvre une fenêtre à sa première note, qui montre son oscilloscope
// jusqu'à la fin de la boucle ; la dernière ouverte passe devant. Une piste qui joue une vidéo importée montre
// l'image que son sample joue à l'instant entendu (note = vitesse, start = où dans la vidéo), et garde la dernière
// vue quand il se tait. Tout est dessiné dans un seul canvas, pour pouvoir l'enregistrer un jour (captureStream).
// Format et fond : par appareil, dans localStorage.

import { sonde } from "./audio.js";
import { basculerLecture } from "./commandes.js";
import { evaluateur, lectures } from "./courbes.js";
import { chargerFilms, films, vue } from "./films.js";
import { app, lecteur } from "./main.js";
import { estGroupe, sonA, sons } from "./modele.js";
import { tracerOnde } from "./panneau.js";
import { couleurPiste } from "./rendu.js";
import { instant } from "./samples.js";

/** Taille de l'image en points (le canvas suit la taille affichée) : le petit côté fait 720. */
const FORMATS = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [720, 720], "4:5": [720, 900] };
const LARGE = 300; // une fenêtre : 300 de large, barre de titre de 28, oscilloscope de 150 (comme le panneau)
const BARRE = 28;
const HAUT = 150;
const ARRONDI = 10;
const MARGE = 8; // une fenêtre ne touche jamais le bord de l'image
const ECRAN = 0.6; // une vidéo : 60 % de la plus grande taille où elle tiendrait dans l'image
const CLE = "gridaw:video";
const FEUX = ["#ff5f57", "#febc2e", "#28c840"]; // fermer, réduire, agrandir
const BORDS_FEUX = ["#e2463f", "#e1a116", "#14ae2b"];

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const dialogue = /** @type {HTMLDialogElement} */ ($("video"));
const scene = $("video-scene");
const image = /** @type {HTMLCanvasElement} */ ($("video-image"));
const champFormat = /** @type {HTMLSelectElement} */ ($("video-format"));
const champFond = /** @type {HTMLInputElement} */ ($("video-fond"));
const boutonLecture = $("video-lecture");

function lireReglages() {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? "{}");
    return { format: r.format in FORMATS ? r.format : "16:9", fond: /^#[0-9a-f]{6}$/i.test(r.fond) ? r.fond : "#2337c6" };
  } catch {
    return { format: "16:9", fond: "#2337c6" };
  }
}
let reglages = lireReglages();
/** id de piste → { x, y, w, h } (h avec la barre de titre) : tiré au hasard à l'ouverture et à chaque changement
 *  de format @type {Map<string, {x: number, y: number, w: number, h: number}>} */
const positions = new Map();
/** id de piste → la dernière image de vidéo montrée @type {Map<string, ImageBitmap>} */
const dernieres = new Map();
/** Pendant l'export (export-video.js) : points du canvas par point de l'image (0 = la taille affichée). */
export const sortie = { echelle: 0 };
/** Les vidéos repartent de leur première image. */
export const recommencer = () => dernieres.clear();
let teintes = { papier: "#fff", ligne: "#ccc" };

/** Tire la place d'une fenêtre de w × h, dans l'ordre où elles s'ouvrent. Tirage rudimentaire, 50 essais au plus :
 *  on retire si elle recouvre presque une fenêtre déjà placée (centres à moins d'une demi-fenêtre moyenne l'un de
 *  l'autre dans les deux sens), ou si son centre tombe à moins d'un tiers du petit côté de l'image de celui de la
 *  précédente. Sans place libre (grandes vidéos), le tirage qui enfreint le moins de règles. */
function placer(id, w, h) {
  positions.delete(id);
  const [L, H] = FORMATS[reglages.format];
  const deja = [...positions.values()];
  const precedente = deja.at(-1);
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  let meilleure = { x: MARGE, y: MARGE, w, h };
  let faute = Infinity;
  for (let essai = 0; essai < 50 && faute > 0; essai++) {
    const b = {
      x: MARGE + Math.random() * Math.max(0, L - w - 2 * MARGE),
      y: MARGE + Math.random() * Math.max(0, H - h - 2 * MARGE),
      w,
      h,
    };
    const [cx, cy] = centre(b);
    const colle = deja.some((d) => {
      const [dx, dy] = centre(d);
      return Math.abs(dx - cx) < (d.w + w) / 4 && Math.abs(dy - cy) < (d.h + h) / 4;
    });
    const pres = precedente && Math.hypot(centre(precedente)[0] - cx, centre(precedente)[1] - cy) < Math.min(L, H) / 3;
    const f = (colle ? 2 : 0) + (pres ? 1 : 0);
    if (f < faute) [meilleure, faute] = [b, f];
  }
  positions.set(id, meilleure);
  return meilleure;
}

/** Le sample vidéo (et son film) que joue la lecture l. */
function filmDe(l) {
  const sample = l && app.projet.samples.find((s) => s.nom === l.onde);
  const film = sample && films.get(sample.cle);
  return film ? { sample, film } : null;
}

/** La première vidéo que joue la piste, avec la lecture et le son où elle commence, ou null. */
function premiereVideo(piste) {
  for (const son of sons(piste)) {
    for (const l of lectures(piste, son)) if (filmDe(l)) return { son, l, ...filmDe(l) };
  }
  return null;
}

/** L'image de vidéo de la piste à la colonne pos (Infinity à l'arrêt) : celle que son sample joue, sinon la
 *  dernière vue, sinon la première qu'elle jouera. */
function imageVideo(piste, pos, premiere) {
  const son = Number.isFinite(pos) ? sonA(piste, pos) : null;
  const l = son && lectures(piste, son).find((m) => m.debut <= pos && pos < m.fin);
  const v = filmDe(l) ? { son, l, ...filmDe(l) } : dernieres.has(piste.id) ? null : premiere;
  if (v) {
    const c = v === premiere ? v.l.debut : pos;
    const i = Math.floor(instant(app.projet, v.sample, v.l, evaluateur(piste, "note", v.son), c) * v.film.fps);
    if (i >= 0 && i < v.film.images.length) {
      const image = vue(v.sample.cle, i);
      for (let k = 1; k <= 6; k++) vue(v.sample.cle, i + k); // les suivantes se décodent d'avance
      if (image) dernieres.set(piste.id, image);
    }
  }
  return dernieres.get(piste.id) ?? null;
}

const arrondi = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** Une fenêtre façon macOS : barre de titre grise, trois feux, nom au milieu, puis l'oscilloscope ou la vidéo sans
 *  marge. */
function fenetre(ctx, piste, { x, y, w, h }, image) {
  const corps = h - BARRE;
  // ombre portée large et douce, puis ombre de contact serrée
  ctx.save();
  arrondi(ctx, x, y, w, h, ARRONDI);
  ctx.fillStyle = "#e8e8e8";
  ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  ctx.fill();
  ctx.shadowColor = "rgba(0, 0, 0, 0.22)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.fill();
  ctx.restore();

  ctx.save();
  arrondi(ctx, x, y, w, h, ARRONDI);
  ctx.clip();
  ctx.fillStyle = "#ececec";
  ctx.fillRect(x, y, w, BARRE);
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  ctx.fillRect(x, y + BARRE - 1, w, 1);
  // l'oscilloscope, comme dans le panneau : un fond à peine teinté de la couleur de la piste, une ligne au milieu
  const couleur = couleurPiste(piste);
  ctx.fillStyle = teintes.papier;
  ctx.fillRect(x, y + BARRE, w, corps);
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = couleur;
  ctx.fillRect(x, y + BARRE, w, corps);
  ctx.globalAlpha = 1;
  ctx.fillStyle = teintes.ligne;
  ctx.fillRect(x, y + BARRE + corps / 2 - 0.5, w, 1);
  ctx.beginPath();
  ctx.rect(x, y + BARRE, w, corps); // la forme d'onde ne déborde pas sur la barre de titre
  ctx.clip();
  if (image === undefined) {
    tracerOnde(ctx, lecteur.joue && lecteur.g ? sonde(lecteur.g, piste.id) : null, x, y + BARRE, w, corps, couleur);
  } else {
    ctx.fillStyle = "#000";
    ctx.fillRect(x, y + BARRE, w, corps);
    if (image) {
      // entière, centrée sur du noir : une autre vidéo de la même piste peut avoir un autre format
      const k = Math.min(w / image.width, corps / image.height);
      const [iw, ih] = [image.width * k, image.height * k];
      ctx.drawImage(image, x + (w - iw) / 2, y + BARRE + (corps - ih) / 2, iw, ih);
    }
  }
  ctx.restore();

  // contour fin, et un liseré clair en haut de la barre
  arrondi(ctx, x + 0.5, y + 0.5, w - 1, h - 1, ARRONDI - 0.5);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.26)";
  ctx.lineWidth = 1;
  ctx.stroke();
  arrondi(ctx, x + 1.5, y + 1.5, w - 3, BARRE, ARRONDI - 1.5);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.fillRect(x, y + 1, w, 1);
  ctx.restore();

  FEUX.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(x + 14 + i * 20, y + BARRE / 2, 6, 0, 2 * Math.PI);
    ctx.fillStyle = c;
    ctx.fill();
    ctx.strokeStyle = BORDS_FEUX[i];
    ctx.lineWidth = 0.5;
    ctx.stroke();
  });

  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Barlow, sans-serif';
  ctx.fillStyle = "#6f6f6f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let nom = piste.nom;
  while (nom.length > 1 && ctx.measureText(nom).width > w - 150) nom = nom.slice(0, -1);
  ctx.fillText(nom === piste.nom ? nom : `${nom.trimEnd()}…`, x + w / 2, y + BARRE / 2 + 0.5);
}

function dessiner() {
  if (!dialogue.open) return;
  requestAnimationFrame(dessiner);
  const [l, h] = FORMATS[reglages.format];
  // la plus grande image au bon format qui tient dans la scène
  const k = Math.min(scene.clientWidth / l, scene.clientHeight / h);
  const dpr = window.devicePixelRatio || 1;
  image.style.width = `${l * k}px`;
  image.style.height = `${h * k}px`;
  const px = sortie.echelle || k * dpr;
  if (image.width !== Math.round(l * px) || image.height !== Math.round(h * px)) {
    image.width = Math.round(l * px);
    image.height = Math.round(h * px);
  }
  const ctx = image.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.fillStyle = reglages.fond;
  ctx.fillRect(0, 0, l, h);

  // à l'arrêt, toutes les fenêtres (on voit la composition) ; en lecture, celles dont la première note a sonné
  const pos = lecteur.joue ? (lecteur.position(sortie.echelle > 0) ?? -1) : Infinity;
  const pistes = app.projet.pistes
    .map((piste, i) => ({ piste, i, debut: estGroupe(piste) ? undefined : sons(piste)[0]?.debut }))
    .filter((x) => x.debut !== undefined);
  $("video-vide").hidden = pistes.length > 0;
  for (const { piste } of pistes.filter((x) => x.debut <= pos).sort((a, b) => a.debut - b.debut || a.i - b.i)) {
    const premiere = premiereVideo(piste);
    const k = premiere ? ECRAN * Math.min(l / premiere.film.largeur, h / premiere.film.hauteur) : 0;
    const w = premiere ? Math.round(premiere.film.largeur * k) : LARGE;
    const haut = BARRE + (premiere ? Math.round(premiere.film.hauteur * k) : HAUT);
    const boite = positions.get(piste.id);
    const b = boite && boite.w === w && boite.h === haut ? boite : placer(piste.id, w, haut);
    fenetre(ctx, piste, b, premiere ? imageVideo(piste, pos, premiere) : undefined);
  }
  boutonLecture.setAttribute("aria-pressed", String(lecteur.joue));
  boutonLecture.setAttribute("aria-label", lecteur.joue ? "Arrêter" : "Lire");
  boutonLecture.title = lecteur.joue ? "Arrêter" : "Lire";
}

async function ouvrir() {
  await chargerFilms(app.projet);
  reglages = lireReglages();
  champFormat.value = reglages.format;
  champFond.value = reglages.fond;
  const css = getComputedStyle(document.documentElement);
  teintes = { papier: css.getPropertyValue("--color-paper").trim(), ligne: css.getPropertyValue("--color-line").trim() };
  positions.clear();
  dernieres.clear();
  dialogue.showModal();
  if (!lecteur.joue) basculerLecture();
  requestAnimationFrame(dessiner);
}

function enregistrer() {
  reglages = { format: champFormat.value in FORMATS ? champFormat.value : "16:9", fond: champFond.value };
  localStorage.setItem(CLE, JSON.stringify(reglages));
}

$("video-ouvrir").addEventListener("click", ouvrir);
$("video-fermer").addEventListener("click", () => dialogue.close());
dialogue.addEventListener("click", (e) => e.target === dialogue && dialogue.close());
dialogue.addEventListener("close", () => {
  if (lecteur.joue) basculerLecture();
  $("feuille").focus();
});
boutonLecture.addEventListener("click", basculerLecture);
// Espace lit ou arrête, sauf dans un champ (le choix du format, la couleur)
dialogue.addEventListener("keydown", (e) => {
  if (e.key !== " " || sortie.echelle || (e.target instanceof Element && e.target.matches("input, select, button"))) return;
  e.preventDefault();
  basculerLecture();
});
champFormat.addEventListener("change", () => {
  enregistrer();
  positions.clear();
});
champFond.addEventListener("input", enregistrer);
