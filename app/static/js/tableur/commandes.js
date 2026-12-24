// @ts-check
// Les commandes qui ne modifient pas les cases : lecture, sampler, menu des paramètres, boutons des
// pistes et du panneau, tempo et longueur, tête de lecture. Branchées au chargement (importé par main.js).

import { PARCOURS } from "./etapes.js";
import { boucleExemple } from "./exemple.js";
import { app, changement, contexte, dire, lecteur, marquer, mode, muter, redessiner, tuto } from "./main.js";
import { MAX_COLONNES, MAX_TEMPO, MIN_TEMPO, PARAMS, arrondirTempo, changerLongueur, fenteA } from "./modele.js";
import { sonde } from "./audio.js";
import { dessinerOscillo } from "./panneau.js";
import * as pistes from "./pistes.js";
import { sampler } from "./samples.js";
import { centre, colonnes } from "./selection.js";
import { choisirClavier, clavier, touches } from "./touches.js";
import "./fichiers.js";
import "./video.js";
import "./export-video.js";

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const feuille = $("feuille");
const cadre = $("cadre");

// ——— boutons ———

export function basculerLecture() {
  if (lecteur.joue) lecteur.arreter();
  else {
    lecteur.demarrer();
    tuto.signaler("lecture");
  }
  $("lecture").setAttribute("aria-pressed", String(lecteur.joue));
  const nom = lecteur.joue ? "Arrêter (Espace)" : "Lire (Espace)";
  $("lecture").setAttribute("aria-label", nom);
  $("lecture").title = nom;
  mode();
  if (lecteur.joue) requestAnimationFrame(suivreLecture);
}

/** Alt+A : fige ce que joue la sélection en un sample, jouable ensuite comme une onde. */
export function samplerSel() {
  const avant = app.projet.pistes.length;
  const [debut] = colonnes(contexte().sel);
  muter((x) => sampler(x.projet, x.rs.slice(x.sel.r0, x.sel.r1 + 1), ...colonnes(x.sel)));
  if (app.projet.pistes.length > avant) allerSurPose(debut);
  feuille.focus();
}

/** Le curseur va sur l'onde de la dernière piste, à la colonne debut : le sample qu'on vient de poser. */
export function allerSurPose(debut) {
  const r = app.rs.findIndex((x) => x.piste === app.projet.pistes.at(-1) && x.param === "onde");
  app.curseur = { r, t: centre(fenteA(app.rs[r].ligne, debut + 0.5)) };
  app.ancre = { ...app.curseur };
  marquer();
}

const FAMILLES = [
  ["Base", ["volume", "note", "start"]],
  ["Voix", ["unisson", "vibrato"]],
  ["Filtre", ["filtre", "passehaut", "resonance"]],
  ["Effets", ["pan", "pompe", "distorsion", "crush", "reverb", "echo"]],
];

export function ouvrirMenuParam(ip) {
  const piste = app.projet.pistes[ip];
  const menu = $("menu-param");
  const liste = pistes.manquants(piste);
  menu.replaceChildren();
  const titre = document.createElement("h2");
  titre.textContent = liste.length ? `Ajouter à ${piste.nom}` : `${piste.nom} a déjà tous les paramètres.`;
  menu.append(titre);
  for (const [famille, params] of FAMILLES) {
    const dedans = params.filter((x) => liste.includes(x));
    if (!dedans.length) continue;
    const t = document.createElement("h3");
    t.textContent = famille;
    menu.append(t);
    for (const param of dedans) menu.append(boutonParam(menu, piste, param));
  }
  menu.showPopover();
  /** @type {HTMLElement | null} */ (menu.querySelector("button"))?.focus();
}

function boutonParam(menu, piste, param) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.touche = PARAMS[param].menu;
  b.append(`${PARAMS[param].nom} `, touches(PARAMS[param].menu.toUpperCase()));
  b.addEventListener("click", () => {
    menu.hidePopover();
    muter(() => pistes.ajouter(app.projet, piste, param));
    const r = app.rs.findIndex((x) => x.piste === piste && x.param === param);
    if (r >= 0) app.curseur = app.ancre = { r, t: app.curseur.t };
    marquer();
    feuille.focus();
  });
  return b;
}

$("menu-param").addEventListener("keydown", (e) => {
  const boutons = [...$("menu-param").querySelectorAll("button")];
  // une lettre ajoute la ligne qu'elle désigne
  const choisi = boutons.find((b) => b.dataset.touche === e.key.toLowerCase());
  if (choisi && !e.ctrlKey && !e.metaKey && !e.altKey) {
    // la touche ne doit pas arriver jusqu'à la feuille, qui reprend le focus : elle y ouvrirait la saisie
    e.preventDefault();
    e.stopPropagation();
    return choisi.click();
  }
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const i = boutons.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
  boutons[(i + (e.key === "ArrowDown" ? 1 : -1) + boutons.length) % boutons.length]?.focus();
});

/** Boutons et réglages de la feuille et du panneau (data-action). */
function action(e) {
  const cible = /** @type {HTMLElement | null} */ (e.target instanceof Element ? e.target.closest("[data-action]") : null);
  if (!cible) return;
  const piste = app.projet.pistes[Number(cible.dataset.ip)];
  const valeur = /** @type {HTMLInputElement} */ (cible).value;
  const faire = {
    deplier: () => muter(() => pistes.deplier(piste, !piste.ouverte)),
    retirer: () => muter(() => pistes.supprimerParam(piste, cible.dataset.param)),
    "ajout-param": () => ouvrirMenuParam(Number(cible.dataset.ip)),
    "supprimer-piste": () => muter(() => pistes.supprimerPiste(app.projet, piste)),
    couleur: () => muter(() => ((piste.couleur = Number(valeur)), "")),
    nom: () => muter(() => ((piste.nom = valeur.trim().slice(0, 24) || piste.nom), "")),
  }[cible.dataset.action ?? ""];
  if (!faire) return;
  if (e.type === "click" && cible.tagName === "INPUT") return;
  if (e.type === "input") return;
  faire();
}
for (const zone of [feuille, $("piste")]) {
  zone.addEventListener("click", action);
  zone.addEventListener("input", action);
  zone.addEventListener("change", action);
}

$("lecture").addEventListener("click", basculerLecture);
// menu ⋮ : il se ferme dès qu'on y choisit quelque chose
$("menu-appli").addEventListener("click", (e) => e.target instanceof Element && e.target.closest("button") && $("menu-appli").hidePopover());
$("sampler").addEventListener("click", samplerSel);
$("aide").addEventListener("click", () => /** @type {HTMLDialogElement} */ ($("raccourcis")).showModal());
$("raccourcis-fermer").addEventListener("click", () => /** @type {HTMLDialogElement} */ ($("raccourcis")).close());
$("raccourcis").addEventListener("click", (e) => e.target === $("raccourcis") && /** @type {HTMLDialogElement} */ ($("raccourcis")).close());
$("raccourcis").addEventListener("close", () => feuille.focus());
$("tuto-ouvrir").addEventListener("click", () => tuto.ouvrir("base"));
$("tuto-avance").addEventListener("click", () => tuto.ouvrir("avance"));

// ——— accueil : à la première visite, et par le menu ———

const accueil = /** @type {HTMLDialogElement} */ ($("accueil"));
$("accueil-base").textContent = `${PARCOURS.base.etapes.length} étapes, une première boucle`;
$("accueil-avance").textContent = `${PARCOURS.avance.etapes.length} étapes, refaire la boucle d'exemple`;
export const ouvrirAccueil = () => accueil.showModal();
$("accueil-ouvrir").addEventListener("click", ouvrirAccueil);
accueil.addEventListener("click", (e) => {
  if (e.target === accueil) return accueil.close(); // clic à côté : mode libre
  const choix = e.target instanceof Element ? /** @type {HTMLElement | null} */ (e.target.closest("[data-accueil]"))?.dataset.accueil : null;
  if (!choix) return;
  accueil.close();
  if (choix === "base" || choix === "avance") tuto.ouvrir(choix);
  if (choix === "exemple") ouvrirExemple();
});
accueil.addEventListener("close", () => feuille.focus());
/** @type {HTMLSelectElement} */ ($("clavier")).value = clavier.preset;
$("clavier").addEventListener("change", (e) => {
  choisirClavier(/** @type {HTMLSelectElement} */ (e.target).value);
  changement(); // panneau et tutoriel redessinés avec les touches du jeu choisi
  if (tuto.ouvert) tuto.afficher(true);
  dire(clavier.preset === "zqsd"
    ? "Clavier zqsd : une lettre par opération, Z Q S D pour bouger, Entrée pour écrire. Le menu ⋮ les liste."
    : "Clavier classique : Alt+lettre pour les opérations, les flèches pour bouger. Le menu ⋮ les liste.");
});
$("exemple").addEventListener("click", () => ouvrirExemple());
async function ouvrirExemple() {
  let projet;
  try {
    projet = await boucleExemple();
  } catch {
    return dire("La boucle d'exemple n'a pas pu s'ouvrir dans ce navigateur. Ta feuille n'a pas bougé.", true);
  }
  if (tuto.ouvert) tuto.fermer();
  muter(() => {
    app.projet = projet;
    return "Boucle d'exemple ouverte. Espace pour l'écouter ; Ctrl+Z pour retrouver ta feuille.";
  });
  feuille.focus();
}
// Entrée dans un champ de la barre : la valeur est prise (change) et la feuille reprend les touches
for (const id of ["tempo", "longueur", "temps"]) $(id).addEventListener("keydown", (e) => e.key === "Enter" && feuille.focus());
// ↑/↓ : un battement de plus ou de moins, comme dans les champs nombre (Maj : un dixième)
$("tempo").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  const champ = /** @type {HTMLInputElement} */ (e.target);
  const t = arrondirTempo(app.projet.tempo + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 0.1 : 1));
  champ.value = String(Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, t))).replace(".", ",");
  champ.dispatchEvent(new Event("change"));
});
$("tempo").addEventListener("change", (e) => {
  // champ texte, pas nombre : la virgule (33,5) y est permise comme le point
  const t = arrondirTempo(Number(/** @type {HTMLInputElement} */ (e.target).value.trim().replace(",", ".") || NaN));
  if (!(t >= MIN_TEMPO && t <= MAX_TEMPO)) {
    return dire(`Le tempo va de ${MIN_TEMPO} à ${MAX_TEMPO} battements par minute, décimales permises (33,5).`, true), changement();
  }
  muter(() => ((app.projet.tempo = t), `Tempo : ${String(t).replace(".", ",")}.`));
});
$("longueur").addEventListener("change", (e) => {
  const pas = Math.round(Number(/** @type {HTMLInputElement} */ (e.target).value));
  if (!(pas >= 1 && pas <= MAX_COLONNES)) {
    return dire(`Le nombre de colonnes va de 1 à ${MAX_COLONNES}.`, true), changement();
  }
  if (pas === app.projet.pas) return;
  muter(() => {
    const moins = pas < app.projet.pas;
    changerLongueur(app.projet, pas);
    return moins ? `Feuille réduite à ${pas} colonnes. Ctrl+Z pour retrouver les autres.` : `${pas} colonnes.`;
  });
});

$("temps").addEventListener("change", (e) => {
  const temps = Math.round(Number(/** @type {HTMLInputElement} */ (e.target).value));
  if (!(temps >= 1 && temps <= 16)) return dire("Les subdivisions vont de 1 à 16 colonnes par temps.", true), changement();
  muter(() => ((app.projet.temps = temps), `${temps} colonne${temps > 1 ? "s" : ""} par temps.`));
});

// ——— zoom horizontal : la largeur d'une colonne, gardée sur cet appareil ———

const ZOOM = "gridaw:zoom";
const SERRE = 22; // px : en dessous, les subdivisions s'effacent, seuls les temps restent marqués
const champZoom = /** @type {HTMLInputElement} */ ($("zoom"));

/** Pose le zoom (en %, 15 à 300) : largeur d'une colonne, subdivisions effacées ou non. Renvoie la largeur. */
function poserZoom(pourcent) {
  const z = Math.min(300, Math.max(15, Math.round(pourcent) || 100));
  const base = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--col"));
  const col = (base * z) / 100;
  cadre.style.setProperty("--col", `${col}px`);
  cadre.classList.toggle("serre", col < SERRE);
  champZoom.value = String(z);
  $("zoom-valeur").textContent = `${z} %`;
  localStorage.setItem(ZOOM, String(z));
  return col;
}
poserZoom(Number(localStorage.getItem(ZOOM))); // au chargement : la feuille sera dessinée au démarrage

/** Zoome en gardant sous ancre (position x dans le cadre) la même colonne. */
function zoomer(pourcent, ancre = cadre.clientWidth / 2) {
  const tete = feuille.querySelector(".coin")?.getBoundingClientRect().width ?? 0;
  const avant = parseFloat(getComputedStyle(feuille).getPropertyValue("--col"));
  const colonne = (cadre.scrollLeft + ancre - tete) / avant;
  const col = poserZoom(pourcent);
  cadre.scrollLeft = colonne * col + tete - ancre;
  redessiner(); // les calques (courbes, contours) suivent la nouvelle largeur
}
champZoom.addEventListener("input", () => zoomer(Number(champZoom.value)));
$("zoom-moins").addEventListener("click", () => zoomer(Number(champZoom.value) / 1.25));
$("zoom-plus").addEventListener("click", () => zoomer(Number(champZoom.value) * 1.25));
// Ctrl+molette, et le pincement d'un pavé tactile (que le navigateur envoie comme Ctrl+molette) : la feuille
// zoome au lieu de la page
cadre.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoomer(Number(champZoom.value) * Math.exp(-e.deltaY * 0.0015), e.clientX - cadre.getBoundingClientRect().left);
  },
  { passive: false },
);

// ——— tête de lecture ———

let derniere = -1;
function suivreLecture() {
  const tete = cadre.querySelector(".tete-lecture") ?? cadre.appendChild(Object.assign(document.createElement("div"), { className: "tete-lecture" }));
  const pos = lecteur.position();
  /** @type {HTMLElement} */ (tete).hidden = pos === null;
  const piste = app.rs[app.curseur.r].piste;
  dessinerOscillo(lecteur.joue && lecteur.g ? sonde(lecteur.g, piste.id) : null, piste);
  if (!lecteur.joue) {
    feuille.querySelector(".col.joue")?.classList.remove("joue");
    derniere = -1;
    return;
  }
  if (pos !== null) {
    /** @type {HTMLElement} */ (tete).style.setProperty("--pos", String(pos));
    /** @type {HTMLElement} */ (tete).style.height = `${feuille.offsetHeight}px`;
    const c = Math.floor(pos);
    if (c !== derniere) {
      derniere = c;
      feuille.querySelector(".col.joue")?.classList.remove("joue");
      feuille.querySelector(`.col[data-c="${c}"]`)?.classList.add("joue");
      for (const k of feuille.querySelectorAll(`.case.son[data-c="${c}"]`)) {
        k.classList.remove("frappe");
        void (/** @type {HTMLElement} */ (k).offsetWidth);
        k.classList.add("frappe");
      }
    }
  }
  requestAnimationFrame(suivreLecture);
}
