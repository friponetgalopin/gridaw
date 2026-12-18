// @ts-check
// Les raccourcis écrits dans un texte deviennent des touches dessinées : « Alt+↑ » donne [Alt]+[↑].

const RACCOURCI = "(?:(?:Ctrl|Alt|Maj)\\+)+(?:Espace|Entrée|Suppr|Pg\\.Préc|Pg\\.Suiv|[A-Z](?![a-zà-ÿ])|[↑↓←→])";
const MORCEAUX = new RegExp(`(\\[[^\\]]+\\]|${RACCOURCI})`);

/** Une case par touche, reliées par « + ». */
export function touches(combinaison) {
  const f = document.createDocumentFragment();
  combinaison.split("+").forEach((k, i) => {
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
