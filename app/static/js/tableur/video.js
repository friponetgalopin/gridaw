// @ts-check
// La vidéo : chaque piste (pas les groupes) ouvre une fenêtre à sa première note, qui montre son oscilloscope, et la
// referme à la fin de sa dernière, ou pendant une pause plus longue que le réglage « pause » (rouverte à la note
// suivante) ; la dernière ouverte passe devant. Une piste qui joue une vidéo importée montre
// l'image que son sample joue à l'instant entendu (note = vitesse, start = où dans la vidéo), et garde la dernière
// vue quand il se tait. Tout est dessiné dans un seul canvas, que l'export enregistre (export-video.js). Taille,
// placement et habillage des fenêtres : reglages-video.js.

import { sonde } from "./audio.js";
import { basculerLecture } from "./commandes.js";
import { evaluateur, lectures } from "./courbes.js";
import { chargerFilms, films, vue } from "./films.js";
import { app, lecteur } from "./main.js";
import { estGroupe, sonA, sons } from "./modele.js";
import { tracerOnde } from "./panneau.js";
import { FORMATS, PAUSE_JAMAIS, montrer, reglages, suivre } from "./reglages-video.js";
import { couleurPiste } from "./rendu.js";
import { instant } from "./samples.js";

const LARGE = 300; // une fenêtre d'oscilloscope à 60 % : 300 de large, 150 de haut (comme le panneau)
const HAUT = 150;
const BARRE = 28; // la barre de titre
const FEUX = ["#ff5f57", "#febc2e", "#28c840"]; // fermer, réduire, agrandir
const BORDS_FEUX = ["#e2463f", "#e1a116", "#14ae2b"];

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const dialogue = /** @type {HTMLDialogElement} */ ($("video"));
const scene = $("video-scene");
const image = /** @type {HTMLCanvasElement} */ ($("video-image"));
const boutonLecture = $("video-lecture");

/** id de piste → { x, y, w, h } (h avec la barre de titre) : tiré au hasard à l'ouverture et quand les réglages
 *  de placement changent @type {Map<string, {x: number, y: number, w: number, h: number}>} */
const positions = new Map();
/** id de piste → la dernière image de vidéo montrée @type {Map<string, ImageBitmap>} */
const dernieres = new Map();
/** Pendant l'export (export-video.js) : points du canvas par point de l'image (0 = la taille affichée). */
export const sortie = { echelle: 0 };
/** Les vidéos repartent de leur première image. */
export const recommencer = () => dernieres.clear();
let teintes = { papier: "#fff", ligne: "#ccc" };

/** Tire la place d'une fenêtre de w × h, dans l'ordre où elles s'ouvrent, à distance « marge » des bords. Tirage
 *  rudimentaire, 50 essais au plus : on retire si elle recouvre presque une fenêtre déjà placée (centres plus
 *  proches que « écart » % de leur taille moyenne dans les deux sens), ou si son centre tombe à moins de « saut » %
 *  du petit côté de l'image de celui de la précédente. Sans place libre, le tirage qui enfreint le moins de règles. */
function placer(id, w, h) {
  positions.delete(id);
  const [L, H] = FORMATS[reglages.format];
  const { marge, ecart, saut } = reglages;
  const deja = [...positions.values()];
  const precedente = deja.at(-1);
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  let meilleure = { x: marge, y: marge, w, h };
  let faute = Infinity;
  for (let essai = 0; essai < 50 && faute > 0; essai++) {
    const b = {
      x: marge + Math.random() * Math.max(0, L - w - 2 * marge),
      y: marge + Math.random() * Math.max(0, H - h - 2 * marge),
      w,
      h,
    };
    const [cx, cy] = centre(b);
    const colle = deja.some((d) => {
      const [dx, dy] = centre(d);
      return Math.abs(dx - cx) < ((d.w + w) / 2) * (ecart / 100) && Math.abs(dy - cy) < ((d.h + h) / 2) * (ecart / 100);
    });
    const [px, py] = precedente ? centre(precedente) : [Infinity, Infinity];
    const pres = Math.hypot(px - cx, py - cy) < Math.min(L, H) * (saut / 100);
    const f = (colle ? 2 : 0) + (pres ? 1 : 0);
    if (f < faute) [meilleure, faute] = [b, f];
  }
  positions.set(id, meilleure);
  return meilleure;
}

/** Taille d'une fenêtre (h avec la barre de titre) : « taille » % de la taille de référence de sa vidéo (entière
 *  dans l'image, ou la remplissant), ou de l'oscilloscope ; jamais plus grande que l'image moins ses marges. */
function taille(premiere, L, H) {
  const t = reglages.taille / 100;
  const barre = reglages.cadre ? BARRE : 0;
  let [w, c] = [(LARGE * t) / 0.6, (HAUT * t) / 0.6];
  if (premiere) {
    const { largeur, hauteur } = premiere.film;
    const k = (reglages.cadrage === "remplir" ? Math.max : Math.min)(L / largeur, H / hauteur) * t;
    [w, c] = [largeur * k, hauteur * k];
  }
  const m = reglages.marge;
  return { w: Math.round(Math.min(w, L - 2 * m)), h: Math.round(Math.min(c, H - 2 * m - barre)) + barre };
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

/** Une fenêtre : l'oscilloscope ou la vidéo, avec au choix un cadre façon macOS (ombre, barre de titre grise, trois
 *  feux, nom au milieu, contour). */
function fenetre(ctx, piste, { x, y, w, h }, image) {
  const { cadre, arrondi: r } = reglages;
  const barre = cadre ? BARRE : 0;
  const corps = h - barre;
  if (cadre) {
    // ombre portée large et douce, puis ombre de contact serrée
    ctx.save();
    arrondi(ctx, x, y, w, h, r);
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
  }

  ctx.save();
  arrondi(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = "#ececec";
  ctx.fillRect(x, y, w, barre);
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  if (cadre) ctx.fillRect(x, y + barre - 1, w, 1);
  if (image === undefined) {
    // l'oscilloscope, comme dans le panneau : un fond à peine teinté de la couleur de la piste, une ligne au milieu
    const couleur = couleurPiste(piste);
    ctx.fillStyle = teintes.papier;
    ctx.fillRect(x, y + barre, w, corps);
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = couleur;
    ctx.fillRect(x, y + barre, w, corps);
    ctx.globalAlpha = 1;
    ctx.fillStyle = teintes.ligne;
    ctx.fillRect(x, y + barre + corps / 2 - 0.5, w, 1);
    ctx.beginPath();
    ctx.rect(x, y + barre, w, corps); // la forme d'onde ne déborde pas sur la barre de titre
    ctx.clip();
    tracerOnde(ctx, lecteur.joue && lecteur.g ? sonde(lecteur.g, piste.id) : null, x, y + barre, w, corps, couleur);
  } else {
    ctx.fillStyle = "#000";
    ctx.fillRect(x, y + barre, w, corps);
    if (image) {
      // toute la fenêtre, recadrée au centre (« cover ») : la fenêtre peut être d'un autre format que la vidéo
      const k = Math.max(w / image.width, corps / image.height);
      const [iw, ih] = [image.width * k, image.height * k];
      ctx.drawImage(image, x + (w - iw) / 2, y + barre + (corps - ih) / 2, iw, ih);
    }
  }
  ctx.restore();
  if (!cadre) return;

  // contour fin, et un liseré clair en haut de la barre
  arrondi(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5));
  ctx.strokeStyle = "rgba(0, 0, 0, 0.26)";
  ctx.lineWidth = 1;
  ctx.stroke();
  arrondi(ctx, x + 1.5, y + 1.5, w - 3, BARRE, Math.max(0, r - 1.5));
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

/** Les moments où la fenêtre d'une piste est ouverte : ses sons, réunis tant que le silence entre deux ne dépasse
 *  pas pause colonnes. */
export function plages(liste, pause) {
  const out = [];
  for (const s of liste) {
    const p = out.at(-1);
    if (p && s.debut - p.fin <= pause) p.fin = s.fin;
    else out.push({ debut: s.debut, fin: s.fin });
  }
  return out;
}

/** L'écran vide : ce qui manque pour qu'une fenêtre s'ouvre. */
function vide(oui) {
  const p = $("video-vide");
  p.hidden = !oui;
  if (oui) {
    p.textContent = reglages.seulesVideos
      ? "Aucune piste ne joue de vidéo. Importe-en une (menu ⋮), ou décoche « Seulement les pistes vidéo »."
      : "Aucune piste ne joue de son. Écris une onde dans la feuille : sa fenêtre s'ouvrira ici.";
  }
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

  // à l'arrêt, toutes les fenêtres (on voit la composition) ; en lecture, celles des pistes entre le début de leur
  // première note et la fin de leur dernière
  const pos = lecteur.joue ? (lecteur.position(sortie.echelle > 0) ?? -1) : Infinity;
  const pause = reglages.pause >= PAUSE_JAMAIS ? Infinity : reglages.pause;
  const pistes = app.projet.pistes
    .filter((piste) => !estGroupe(piste))
    .map((piste, i) => ({ piste, i, plages: plages(sons(piste), pause), premiere: premiereVideo(piste) }))
    .filter((x) => x.plages.length && (x.premiere || !reglages.seulesVideos));
  vide(pistes.length === 0);
  const ouvertes = pistes
    .map((x) => ({ ...x, plage: pos === Infinity ? x.plages[0] : x.plages.find((p) => p.debut <= pos && pos < p.fin) }))
    .filter((x) => x.plage);
  for (const { piste, premiere } of ouvertes.sort((a, b) => a.plage.debut - b.plage.debut || a.i - b.i)) {
    const { w, h: haut } = taille(premiere, l, h);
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
  montrer();
  const css = getComputedStyle(document.documentElement);
  teintes = { papier: css.getPropertyValue("--color-paper").trim(), ligne: css.getPropertyValue("--color-line").trim() };
  positions.clear();
  dernieres.clear();
  dialogue.showModal();
  if (!lecteur.joue) basculerLecture();
  requestAnimationFrame(dessiner);
}

$("video-ouvrir").addEventListener("click", ouvrir);
$("video-fermer").addEventListener("click", () => dialogue.close());
dialogue.addEventListener("click", (e) => e.target === dialogue && dialogue.close());
dialogue.addEventListener("close", () => {
  if (lecteur.joue) basculerLecture();
  $("feuille").focus();
});
boutonLecture.addEventListener("click", basculerLecture);
// Espace lit ou arrête, sauf dans un champ (le choix du format, la couleur…)
dialogue.addEventListener("keydown", (e) => {
  if (e.key !== " " || sortie.echelle || (e.target instanceof Element && e.target.matches("input, select, button, summary"))) return;
  e.preventDefault();
  basculerLecture();
});
// les fenêtres sont retirées quand changent l'image, les marges ou les règles de placement ; une taille qui change
// replace seulement les fenêtres touchées (dessiner)
suivre((cle) => ["format", "marge", "ecart", "saut", "tout"].includes(cle) && positions.clear());
