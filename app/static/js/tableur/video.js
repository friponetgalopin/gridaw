// @ts-check
// La vidéo : chaque piste (pas les groupes) ouvre une fenêtre à sa première note, qui montre son oscilloscope
// jusqu'à la fin de la boucle ; la dernière ouverte passe devant. Tout est dessiné dans un seul canvas, pour
// pouvoir l'enregistrer un jour (captureStream). Format et fond : par appareil, dans localStorage.

import { sonde } from "./audio.js";
import { basculerLecture } from "./commandes.js";
import { app, lecteur } from "./main.js";
import { estGroupe, sons } from "./modele.js";
import { tracerOnde } from "./panneau.js";
import { couleurPiste } from "./rendu.js";

/** Taille de l'image en points (le canvas suit la taille affichée) : le petit côté fait 720. */
const FORMATS = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [720, 720], "4:5": [720, 900] };
const LARGE = 300; // une fenêtre : 300 de large, barre de titre de 28, oscilloscope de 150 (comme le panneau)
const BARRE = 28;
const HAUT = 150;
const ARRONDI = 10;
const MARGE = 8; // une fenêtre ne touche jamais le bord de l'image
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
/** id de piste → [x, y] : tiré au hasard à l'ouverture et à chaque changement de format */
const positions = new Map();
let teintes = { papier: "#fff", ligne: "#ccc" };

/** Tire la place d'une fenêtre, dans l'ordre où elles s'ouvrent. Tirage rudimentaire, 50 essais au plus : on
 *  retire si elle recouvre presque une fenêtre déjà placée (moins d'une demi-fenêtre d'écart dans les deux sens),
 *  ou si elle tombe à moins d'un tiers du petit côté de l'image de la précédente. */
function placer(id) {
  const [l, h] = FORMATS[reglages.format];
  const haut = BARRE + HAUT;
  const deja = [...positions.values()];
  const precedente = deja.at(-1);
  let p = [0, 0];
  for (let essai = 0; essai < 50; essai++) {
    p = [MARGE + Math.random() * (l - LARGE - 2 * MARGE), MARGE + Math.random() * (h - haut - 2 * MARGE)];
    const colle = deja.some(([x, y]) => Math.abs(x - p[0]) < LARGE / 2 && Math.abs(y - p[1]) < haut / 2);
    const pres = precedente && Math.hypot(precedente[0] - p[0], precedente[1] - p[1]) < Math.min(l, h) / 3;
    if (!colle && !pres) break;
  }
  positions.set(id, p);
  return p;
}

const arrondi = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** Une fenêtre façon macOS : barre de titre grise, trois feux, nom au milieu, puis l'oscilloscope sans marge. */
function fenetre(ctx, piste, x, y) {
  const h = BARRE + HAUT;
  // ombre portée large et douce, puis ombre de contact serrée
  ctx.save();
  arrondi(ctx, x, y, LARGE, h, ARRONDI);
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
  arrondi(ctx, x, y, LARGE, h, ARRONDI);
  ctx.clip();
  ctx.fillStyle = "#ececec";
  ctx.fillRect(x, y, LARGE, BARRE);
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
  ctx.fillRect(x, y + BARRE - 1, LARGE, 1);
  // l'oscilloscope, comme dans le panneau : un fond à peine teinté de la couleur de la piste, une ligne au milieu
  const couleur = couleurPiste(piste);
  ctx.fillStyle = teintes.papier;
  ctx.fillRect(x, y + BARRE, LARGE, HAUT);
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = couleur;
  ctx.fillRect(x, y + BARRE, LARGE, HAUT);
  ctx.globalAlpha = 1;
  ctx.fillStyle = teintes.ligne;
  ctx.fillRect(x, y + BARRE + HAUT / 2 - 0.5, LARGE, 1);
  const analyseur = lecteur.joue && lecteur.g ? sonde(lecteur.g, piste.id) : null;
  ctx.beginPath();
  ctx.rect(x, y + BARRE, LARGE, HAUT); // la forme d'onde ne déborde pas sur la barre de titre
  ctx.clip();
  tracerOnde(ctx, analyseur, x, y + BARRE, LARGE, HAUT, couleur);
  ctx.restore();

  // contour fin, et un liseré clair en haut de la barre
  arrondi(ctx, x + 0.5, y + 0.5, LARGE - 1, h - 1, ARRONDI - 0.5);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.26)";
  ctx.lineWidth = 1;
  ctx.stroke();
  arrondi(ctx, x + 1.5, y + 1.5, LARGE - 3, BARRE, ARRONDI - 1.5);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.fillRect(x, y + 1, LARGE, 1);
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
  while (nom.length > 1 && ctx.measureText(nom).width > LARGE - 150) nom = nom.slice(0, -1);
  ctx.fillText(nom === piste.nom ? nom : `${nom.trimEnd()}…`, x + LARGE / 2, y + BARRE / 2 + 0.5);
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
  if (image.width !== Math.round(l * k * dpr)) {
    image.width = Math.round(l * k * dpr);
    image.height = Math.round(h * k * dpr);
  }
  const ctx = image.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
  ctx.fillStyle = reglages.fond;
  ctx.fillRect(0, 0, l, h);

  // à l'arrêt, toutes les fenêtres (on voit la composition) ; en lecture, celles dont la première note a sonné
  const pos = lecteur.joue ? (lecteur.position() ?? -1) : Infinity;
  const pistes = app.projet.pistes
    .map((piste, i) => ({ piste, i, debut: estGroupe(piste) ? undefined : sons(piste)[0]?.debut }))
    .filter((x) => x.debut !== undefined);
  $("video-vide").hidden = pistes.length > 0;
  for (const { piste } of pistes.filter((x) => x.debut <= pos).sort((a, b) => a.debut - b.debut || a.i - b.i)) {
    const [x, y] = positions.get(piste.id) ?? placer(piste.id);
    fenetre(ctx, piste, x, y);
  }
  boutonLecture.setAttribute("aria-pressed", String(lecteur.joue));
  boutonLecture.setAttribute("aria-label", lecteur.joue ? "Arrêter" : "Lire");
  boutonLecture.title = lecteur.joue ? "Arrêter" : "Lire";
}

function ouvrir() {
  reglages = lireReglages();
  champFormat.value = reglages.format;
  champFond.value = reglages.fond;
  const css = getComputedStyle(document.documentElement);
  teintes = { papier: css.getPropertyValue("--color-paper").trim(), ligne: css.getPropertyValue("--color-line").trim() };
  positions.clear();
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
  if (e.key !== " " || (e.target instanceof Element && e.target.matches("input, select, button"))) return;
  e.preventDefault();
  basculerLecture();
});
champFormat.addEventListener("change", () => {
  enregistrer();
  positions.clear();
});
champFond.addEventListener("input", enregistrer);
