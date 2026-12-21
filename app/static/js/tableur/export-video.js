// @ts-check
// L'export de la vidéo : la fenêtre Vidéo enregistrée telle qu'elle joue, image (résolution au choix) et
// son du master, sur deux tours de boucle depuis la colonne 1. En temps réel (MediaRecorder) : l'onglet doit rester
// visible, sinon le navigateur cesse de dessiner. MP4 si le navigateur sait l'écrire, sinon WEBM. Tout reste dans
// le navigateur : le fichier part dans les téléchargements.

import { dureePas } from "./audio.js";
import { basculerLecture } from "./commandes.js";
import { app, lecteur } from "./main.js";
import { reglages } from "./reglages-video.js";
import { recommencer, sortie } from "./video.js";

const TOURS = 2;
// MP4 seulement en H.264 : un MP4 en VP9 ne s'ouvre pas dans QuickTime ni sur iPhone
const TYPES = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm"];

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const dialogue = /** @type {HTMLDialogElement} */ ($("video"));
const image = /** @type {HTMLCanvasElement} */ ($("video-image"));
const bouton = $("video-exporter");
const etat = $("video-etat");
const bloques = /** @type {HTMLInputElement[]} */ ([$("video-lecture"), $("video-defauts"), ...dialogue.querySelectorAll("[data-reglage]")]);
const secondes = (s) => s.toFixed(1).replace(".", ",");

/** L'export en cours @type {{ rec: MediaRecorder, son: MediaStreamAudioDestinationNode, minuteur: number,
 *  annule: string, duree: number } | null} */
let enCours = null;

function exporter() {
  if (enCours) return arreter("Export annulé : rien n'a été enregistré.");
  const type = TYPES.find((t) => window.MediaRecorder?.isTypeSupported(t));
  if (!type || !image.captureStream) {
    etat.textContent = "Ce navigateur n'enregistre pas de vidéo. Chrome, Edge, Firefox et Safari récents le font.";
    return;
  }
  if (lecteur.joue) basculerLecture();
  const g = lecteur.assurer();
  const son = g.ctx.createMediaStreamDestination();
  g.comp.connect(son);
  sortie.echelle = reglages.resolution / 720; // le petit côté de l'image fait 720 points
  recommencer();
  const flux = new MediaStream([...image.captureStream(60).getVideoTracks(), ...son.stream.getAudioTracks()]);
  const rec = new MediaRecorder(flux, { mimeType: type, videoBitsPerSecond: 8e6 * (reglages.resolution / 1080) ** 2, audioBitsPerSecond: 192e3 });
  /** @type {Blob[]} */
  const morceaux = [];
  rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
  const duree = TOURS * app.projet.pas * dureePas(app.projet);
  rec.onstop = () => {
    const fini = enCours;
    enCours = null;
    if (!fini || fini.annule) return;
    const nom = `gridaw-${new Date().toISOString().slice(0, 10)}.${type.includes("mp4") ? "mp4" : "webm"}`;
    const lien = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(new Blob(morceaux, { type: type.split(";")[0] })),
      download: nom,
    });
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
    etat.textContent = `${nom} enregistré : ${TOURS} tours de boucle, ${secondes(duree)} s (dossier des téléchargements).`;
  };
  rec.start(1000);
  basculerLecture(); // la colonne 1 sonne dans 50 ms (Lecteur.demarrer)
  const debut = lecteur.prochain;
  enCours = { rec, son, duree, annule: "", minuteur: 0 };
  enCours.minuteur = setInterval(() => {
    const t = Math.max(0, g.ctx.currentTime - debut);
    if (t >= duree) arreter("");
    else etat.textContent = `Enregistrement : ${secondes(t)} s sur ${secondes(duree)} s. Garde cet onglet visible.`;
  }, 20);
  bouton.textContent = "Annuler l'export";
  for (const champ of bloques) champ.disabled = true;
}

/** Fin de l'export : annule (avec ce message) ou, sans message, télécharge ce qui a été enregistré. */
function arreter(annule) {
  if (!enCours) return;
  clearInterval(enCours.minuteur);
  enCours.annule = annule;
  if (annule) etat.textContent = annule;
  enCours.rec.stop();
  lecteur.g?.comp.disconnect(enCours.son);
  if (lecteur.joue) basculerLecture();
  sortie.echelle = 0;
  bouton.textContent = "Exporter la vidéo";
  for (const champ of bloques) champ.disabled = false;
}

bouton.addEventListener("click", exporter);
dialogue.addEventListener("close", () => {
  arreter("Export annulé : la fenêtre Vidéo a été fermée.");
  etat.textContent = "";
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) arreter("Export arrêté : l'onglet a été masqué. Relance-le en gardant l'onglet visible.");
});
