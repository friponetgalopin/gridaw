// @ts-check
// Les vidéos importées. Leur son devient un sample comme un autre (fichiers.js) ; leur image est gardée à part, en
// petites images JPEG (FPS par seconde, COTE points au plus de côté), dans ce navigateur (stockage.js, magasin
// « films ») et dans le .gdw. La fenêtre vidéo (video.js) montre l'image que le sample joue à l'instant entendu.

import { garderFilm, lireFilm } from "./stockage.js";

const FPS = 24;
const COTE = 640;
const QUALITE = 0.6;
const VITESSE = 2; // l'extraction lit la vidéo deux fois plus vite que nature (48 images à prendre par seconde)
export const MAX_FILM = 120; // secondes

/** @typedef {{ fps: number, largeur: number, hauteur: number, images: Blob[] }} Film */
/** clé du sample → ses images @type {Map<string, Film>} */
export const films = new Map();

export const estVideo = (fichier) =>
  fichier.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|ogv)$/i.test(fichier.name);

/** Lit la vidéo muette, plus vite que nature, et garde l'image affichée tous les 1/FPS s. suivi(secondes lues, durée
 *  ou NaN). Rejette avec une erreur dont le message dit pourquoi : "illisible", "son" (aucune image : c'est un
 *  son), "longue" (plus de MAX_FILM s), "bloquee". Résout à { film, duree }. */
export function extraire(fichier, suivi) {
  return new Promise((ok, ko) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.className = "extraction";
    const url = URL.createObjectURL(fichier);
    /** @type {Promise<Blob>[]} */
    const images = [];
    let largeur = 0;
    let hauteur = 0;
    let lu = 0;
    let veille = 0;
    const finir = (erreur) => {
      clearTimeout(veille);
      v.onerror = v.onended = null;
      v.pause();
      v.remove();
      URL.revokeObjectURL(url);
      if (erreur) return ko(new Error(erreur));
      const duree = Number.isFinite(v.duration) ? v.duration : lu;
      while (images.length && images.length < Math.ceil(duree * FPS)) images.push(images[images.length - 1]);
      Promise.all(images).then((liste) => ok({ film: { fps: FPS, largeur, hauteur, images: liste }, duree }), ko);
    };
    const guetter = () => {
      clearTimeout(veille);
      veille = setTimeout(() => finir("bloquee"), 15000);
    };
    const prendre = (_, meta) => {
      if (!largeur) return;
      lu = meta.mediaTime;
      if (lu > MAX_FILM) return finir("longue");
      const i = Math.floor(lu * FPS + 1e-6);
      if (i >= images.length) {
        const toile = new OffscreenCanvas(largeur, hauteur);
        toile.getContext("2d")?.drawImage(v, 0, 0, largeur, hauteur);
        const image = toile.convertToBlob({ type: "image/jpeg", quality: QUALITE });
        while (images.length < i) images.push(images[images.length - 1] ?? image); // images sautées : la précédente
        images.push(image);
      }
      suivi(lu, v.duration);
      guetter();
      v.requestVideoFrameCallback(prendre);
    };
    v.onerror = () => finir("illisible");
    v.onended = () => finir("");
    v.onloadedmetadata = () => {
      if (!v.videoWidth) return finir("son");
      if (v.duration > MAX_FILM) return finir("longue");
      const k = Math.min(1, COTE / Math.max(v.videoWidth, v.videoHeight));
      largeur = Math.max(2, Math.round(v.videoWidth * k));
      hauteur = Math.max(2, Math.round(v.videoHeight * k));
      v.playbackRate = VITESSE;
      v.play().catch(() => finir("illisible"));
      guetter();
    };
    if (!("requestVideoFrameCallback" in v)) return finir("illisible");
    v.requestVideoFrameCallback(prendre);
    document.body.append(v); // hors du document, certains navigateurs ne décodent pas les images
    v.src = url;
  });
}

/** Garde les images d'une vidéo pour ce sample, ici et dans ce navigateur. */
export function poserFilm(cle, film) {
  films.set(cle, film);
  garderFilm(cle, film);
}

/** Relit dans ce navigateur les images des sons importés du projet qui ne sont pas encore chargées. */
export const chargerFilms = (projet) =>
  Promise.all(
    projet.samples
      .filter((s) => s.fichier && !films.has(s.cle))
      .map(async (s) => {
        const film = await lireFilm(s.cle);
        if (film?.images?.length) films.set(s.cle, film);
      }),
  );

const MAX_VUES = 48;
/** images décodées, les plus récemment vues en dernier @type {Map<string, ImageBitmap | null>} */
const vues = new Map();
/** L'image i du film de cette clé, décodée, ou null si elle ne l'est pas encore (le décodage part alors). */
export function vue(cle, i) {
  const blob = films.get(cle)?.images[i];
  if (!blob) return null;
  const k = `${cle} ${i}`;
  const deja = vues.get(k);
  vues.delete(k);
  vues.set(k, deja ?? null);
  if (deja === undefined) {
    createImageBitmap(blob)
      .then((b) => vues.has(k) && vues.set(k, b))
      .catch(() => {});
    // les plus anciennes sont oubliées, pas fermées : la fenêtre peut encore montrer la dernière vue
    if (vues.size > MAX_VUES) vues.delete(/** @type {string} */ (vues.keys().next().value));
  }
  return deja ?? null;
}
