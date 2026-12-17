// @ts-check
// Les commandes qui ne modifient pas les cases : lecture, écoute, lien, export, menu des paramètres, boutons des
// pistes et du panneau, tempo et longueur, tête de lecture. Branchées au chargement (importé par main.js).

import { exporter } from "./audio.js";
import { boucleExemple } from "./exemple.js";
import { app, changement, dire, lecteur, marquer, mode, muter, sauver, tuto } from "./main.js";
import { MAX_COLONNES, PARAMS, changerLongueur, estGroupe, sons, texteValeur } from "./modele.js";
import * as pistes from "./pistes.js";
import { preparer, sampler } from "./samples.js";
import { colonnes } from "./selection.js";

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
  $("lecture-texte").textContent = lecteur.joue ? "Arrêter" : "Lire";
  mode();
  if (lecteur.joue) requestAnimationFrame(suivreLecture);
}

export function ecouterCurseur() {
  const r = app.rs[app.curseur.r];
  if (estGroupe(r.piste)) return dire(`Maj+Espace écoute une note : va sur une piste de ${r.piste.nom}.`, true);
  const son = sons(r.piste).find((s) => app.curseur.t >= s.debut && app.curseur.t < s.fin);
  if (!son) return dire("Rien à écouter ici : pas de son dans cette colonne pour cette piste.", true);
  lecteur.ecouter(r.piste, son);
  tuto.signaler("ecoute");
  dire(`${r.piste.nom}, colonne ${son.debut + 1}.`);
}

export async function copierLien() {
  await sauver();
  try {
    await navigator.clipboard.writeText(location.href);
    dire("Lien copié : il contient toute la feuille. Colle-le à qui tu veux.");
    tuto.signaler("lien");
  } catch {
    dire("Le navigateur a refusé la copie. Le lien est dans la barre d'adresse : copie-le de là.", true);
  }
}

/** Ctrl+Maj+S : fige ce que joue la sélection en un sample, jouable ensuite comme une onde. */
export function samplerSel() {
  muter((x) => sampler(x.projet, x.rs.slice(x.sel.r0, x.sel.r1 + 1), ...colonnes(x.sel)));
  feuille.focus();
}

export async function lancerExport() {
  if (!app.projet.pistes.some((p) => !estGroupe(p) && sons(p).length)) {
    return dire("Rien à exporter : la feuille n'a encore aucun son. Écris une note pour commencer.", true);
  }
  const bouton = /** @type {HTMLButtonElement} */ ($("exporter"));
  bouton.disabled = true;
  mode("Export");
  dire("Export en cours : deux tours de boucle…");
  try {
    await preparer(app.projet);
    const { blob, secondes } = await exporter(app.projet);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gridaw-${app.projet.tempo}bpm.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    dire(`${a.download} téléchargé : ${secondes.toFixed(1).replace(".", ",")} s, deux tours de boucle.`);
    tuto.signaler("export");
  } catch {
    dire("Export impossible : le navigateur a refusé le rendu audio. Réessaie, ou ouvre la feuille dans Chrome ou Firefox.", true);
  } finally {
    bouton.disabled = false;
    mode();
  }
}

export function ouvrirMenuParam(ip) {
  const piste = app.projet.pistes[ip];
  const menu = $("menu-param");
  const liste = pistes.manquants(piste);
  menu.replaceChildren();
  const titre = document.createElement("h2");
  titre.textContent = liste.length ? `Ajouter à ${piste.nom}` : `${piste.nom} a déjà tous les paramètres.`;
  menu.append(titre);
  for (const param of liste) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${PARAMS[param].nom} (neutre : ${texteValeur(param, PARAMS[param].defaut)})`;
    b.addEventListener("click", () => {
      menu.hidePopover();
      muter(() => pistes.ajouter(app.projet, piste, param));
      const r = app.rs.findIndex((x) => x.piste === piste && x.param === param);
      if (r >= 0) app.curseur = app.ancre = { r, t: app.curseur.t };
      marquer();
      feuille.focus();
    });
    menu.append(b);
  }
  menu.showPopover();
  /** @type {HTMLElement | null} */ (menu.querySelector("button"))?.focus();
}
$("menu-param").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  const boutons = [...$("menu-param").querySelectorAll("button")];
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
    muet: () => muter(() => pistes.basculerMuet(piste)),
    solo: () => muter(() => pistes.basculerSolo(app.projet, piste)),
    retirer: () => muter(() => pistes.supprimerParam(piste, cible.dataset.param)),
    "ajout-param": () => ouvrirMenuParam(Number(cible.dataset.ip)),
    "supprimer-piste": () => muter(() => pistes.supprimerPiste(app.projet, piste)),
    volume: () => muter(() => ((piste.volume = Number(valeur)), "")),
    couleur: () => muter(() => ((piste.couleur = Number(valeur)), "")),
    nom: () => muter(() => ((piste.nom = valeur.trim().slice(0, 24) || piste.nom), "")),
  }[cible.dataset.action ?? ""];
  if (!faire) return;
  if (e.type === "click" && cible.tagName === "INPUT") return;
  if (e.type === "input" && cible.dataset.action !== "volume") return;
  faire();
}
for (const zone of [feuille, $("piste")]) {
  zone.addEventListener("click", action);
  zone.addEventListener("input", action);
  zone.addEventListener("change", action);
}

$("lecture").addEventListener("click", basculerLecture);
$("lien").addEventListener("click", copierLien);
$("exporter").addEventListener("click", lancerExport);
$("sampler").addEventListener("click", samplerSel);
$("aide").addEventListener("click", () => /** @type {HTMLDialogElement} */ ($("raccourcis")).showModal());
$("raccourcis-fermer").addEventListener("click", () => /** @type {HTMLDialogElement} */ ($("raccourcis")).close());
$("raccourcis").addEventListener("click", (e) => e.target === $("raccourcis") && /** @type {HTMLDialogElement} */ ($("raccourcis")).close());
$("raccourcis").addEventListener("close", () => feuille.focus());
$("tuto-ouvrir").addEventListener("click", () => tuto.ouvrir());
$("exemple").addEventListener("click", () => {
  if (tuto.ouvert) tuto.fermer();
  muter(() => {
    app.projet = boucleExemple();
    return "Boucle d'exemple ouverte. Espace pour l'écouter ; Ctrl+Z pour retrouver ta feuille.";
  });
  feuille.focus();
});
$("tempo").addEventListener("change", (e) => {
  const t = Math.round(Number(/** @type {HTMLInputElement} */ (e.target).value));
  if (!(t >= 40 && t <= 240)) return dire("Le tempo va de 40 à 240 battements par minute.", true), changement();
  muter(() => ((app.projet.tempo = t), `Tempo : ${t}.`));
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
  const temps = Number(/** @type {HTMLSelectElement} */ (e.target).value);
  muter(() => ((app.projet.temps = temps), temps === 3 ? "Ternaire : 3 colonnes par temps." : "Binaire : 4 colonnes par temps."));
});

// ——— tête de lecture ———

let derniere = -1;
function suivreLecture() {
  const tete = cadre.querySelector(".tete-lecture") ?? cadre.appendChild(Object.assign(document.createElement("div"), { className: "tete-lecture" }));
  const pos = lecteur.position();
  /** @type {HTMLElement} */ (tete).hidden = pos === null;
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
