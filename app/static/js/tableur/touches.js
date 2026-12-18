// @ts-check
// Les raccourcis écrits dans un texte deviennent des touches dessinées : « Alt+↑ » donne [Alt]+[↑]. Les textes
// sont écrits pour le jeu classique ; avec le jeu zqsd, chaque raccourci est montré dans sa version zqsd.

const CLE = "gridaw:clavier";
/** Le jeu de touches choisi : « classique » (Alt+lettre, flèches) ou « zqsd » (une lettre, ZQSD). */
export const clavier = { preset: localStorage.getItem(CLE) === "zqsd" ? "zqsd" : "classique" };
document.documentElement.dataset.clavier = clavier.preset;

export function choisirClavier(preset) {
  clavier.preset = preset === "zqsd" ? "zqsd" : "classique";
  localStorage.setItem(CLE, clavier.preset);
  document.documentElement.dataset.clavier = clavier.preset;
}

const EN_ZQSD = { "Alt+↑": "E", "Alt+↓": "A", "Alt+←": "W", "Alt+→": "X", "Alt+S": "T", "Alt+D": "B", "Alt+A": "R",
  "Alt+X": "K", "↑": "Z", "↓": "S", "←": "Q", "→": "D" };

/** Un raccourci du jeu classique, tel qu'il se tape dans le jeu choisi. */
function traduire(c) {
  if (clavier.preset !== "zqsd") return c;
  if (c in EN_ZQSD) return EN_ZQSD[c];
  if (/^Alt\+[A-Z]$/.test(c)) return c.slice(4);
  const m = /^Maj\+([↑↓←→])$/.exec(c);
  return m ? `Maj+${EN_ZQSD[m[1]]}` : c;
}

const RACCOURCI = "(?:(?:Ctrl|Alt|Maj)\\+)+(?:Espace|Entrée|Suppr|Pg\\.Préc|Pg\\.Suiv|[A-Z](?![a-zà-ÿ])|[↑↓←→])";
const MORCEAUX = new RegExp(`(\\[[^\\]]+\\]|${RACCOURCI})`);

/** Une case par touche, reliées par « + ». */
export function touches(combinaison) {
  const f = document.createDocumentFragment();
  traduire(combinaison)
    .split("+")
    .forEach((k, i) => {
      if (i) f.append("+");
      const kbd = document.createElement("kbd");
      kbd.textContent = k;
      if (/^[↑↓←→]$/.test(k)) kbd.className = "fleche"; // ← et → manquent aux polices de l'appli
      f.append(kbd);
    });
  return f;
}

/** Le texte, avec ses raccourcis et ce qui est entre crochets ([C3], [Entrée]) dessinés en touches. */
export function avecTouches(texte) {
  const f = document.createDocumentFragment();
  for (const m of texte.split(MORCEAUX)) {
    if (m.startsWith("[")) f.append(touches(m.slice(1, -1)));
    else if (MORCEAUX.test(m)) f.append(touches(m));
    else if (m) f.append(m);
  }
  return f;
}
