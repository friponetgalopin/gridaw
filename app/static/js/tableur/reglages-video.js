// @ts-check
// Les réglages de la fenêtre Vidéo et de son export, par appareil (localStorage « gridaw:video »). Chaque champ du
// dialogue porte data-reglage="<clé>" ; un changement est gardé et se voit à l'image suivante.

/** Taille de l'image en points (le canvas suit la taille affichée) : le petit côté fait 720. */
export const FORMATS = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [720, 720], "4:5": [720, 900] };
const CLE = "gridaw:video";
const DEFAUTS = {
  format: "16:9",
  fond: "#2337c6",
  resolution: 1080, // petit côté de l'export, en pixels
  cadrage: "entiere", // la taille de référence d'une vidéo : entière dans l'image, ou la remplissant
  taille: 60, // % de cette taille de référence (une fenêtre d'oscilloscope suit : 300 de large à 60 %)
  ecart: 50, // % : deux fenêtres dont les centres sont plus proches que ce % de leur taille moyenne se retirent
  saut: 33, // % du petit côté de l'image : distance minimale au centre de la fenêtre précédente
  cadre: true, // barre de titre, contour et ombre façon macOS
  seulesVideos: false, // seulement les fenêtres des pistes qui jouent une vidéo importée
  pause: 32, // colonnes de silence au-delà desquelles une fenêtre se ferme jusqu'à la note suivante ; 32 = jamais
  arrondi: 10,
  marge: 8, // une fenêtre ne s'approche pas plus près du bord de l'image
};
const CHOIX = { format: Object.keys(FORMATS), cadrage: ["entiere", "remplir"], resolution: [720, 1080, 1440, 2160] };
export const PAUSE_JAMAIS = 32;
const BORNES = { pause: [0, PAUSE_JAMAIS], taille: [10, 100], ecart: [0, 100], saut: [0, 100], arrondi: [0, 40], marge: [0, 100] };
const UNITES = { taille: " %", ecart: " %", saut: " %", arrondi: "", marge: "" };
// pause n : un silence de n + 1 colonnes ou plus ferme la fenêtre (les sons commencent et finissent sur une colonne)
const TEXTES = { pause: (v) => (v >= PAUSE_JAMAIS ? "jamais" : `≥ ${v + 1} colonne${v > 0 ? "s" : ""}`) };

/** Les réglages valides tirés de brut, les défauts pour le reste. */
function valider(brut) {
  const r = { ...DEFAUTS };
  for (const [cle, defaut] of Object.entries(DEFAUTS)) {
    const v = brut?.[cle];
    if (typeof defaut === "boolean") r[cle] = typeof v === "boolean" ? v : defaut;
    else if (cle === "fond") r[cle] = /^#[0-9a-f]{6}$/i.test(v) ? v : defaut;
    else if (CHOIX[cle]) r[cle] = CHOIX[cle].find((c) => String(c) === String(v)) ?? defaut;
    else if (Number.isFinite(Number(v))) r[cle] = Math.min(BORNES[cle][1], Math.max(BORNES[cle][0], Number(v)));
  }
  return r;
}

function lire() {
  try {
    return valider(JSON.parse(localStorage.getItem(CLE) ?? "{}"));
  } catch {
    return { ...DEFAUTS };
  }
}

export const reglages = lire();
const champs = /** @type {HTMLInputElement[]} */ ([...document.querySelectorAll("#video [data-reglage]")]);

/** Remet les champs à l'image des réglages. */
export function montrer() {
  Object.assign(reglages, lire());
  for (const champ of champs) {
    const cle = /** @type {string} */ (champ.dataset.reglage);
    if (champ.type === "checkbox") champ.checked = reglages[cle];
    else champ.value = String(reglages[cle]);
    const sortie = document.getElementById(`${champ.id}-valeur`);
    if (sortie) sortie.textContent = TEXTES[cle]?.(reglages[cle]) ?? `${reglages[cle]}${UNITES[cle] ?? ""}`;
  }
}

function garder(valeurs) {
  Object.assign(reglages, valider(valeurs));
  localStorage.setItem(CLE, JSON.stringify(reglages));
  montrer();
}

/** rappel(clé) à chaque changement d'un champ, après l'avoir gardé ; « tout » quand on revient aux défauts. */
export function suivre(rappel) {
  for (const champ of champs) {
    champ.addEventListener(champ.type === "checkbox" || champ.tagName === "SELECT" ? "change" : "input", () => {
      const cle = /** @type {string} */ (champ.dataset.reglage);
      garder({ ...reglages, [cle]: champ.type === "checkbox" ? champ.checked : champ.value });
      rappel(cle);
    });
  }
  document.getElementById("video-defauts")?.addEventListener("click", () => {
    garder({ ...DEFAUTS, format: reglages.format, fond: reglages.fond });
    rappel("tout");
  });
}
