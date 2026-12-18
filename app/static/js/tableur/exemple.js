// @ts-check
// La boucle d'exemple, faite dans gridaw par Eliott : c'est un lien de partage (ce qui suit « # » dans l'adresse),
// relu et validé comme n'importe quel lien. Pour la changer : coller ici le texte d'après « # » d'un autre lien.

import { decoder } from "./partage.js";

const LIEN = [
  "7Vxbb5swFP4rlZ-phMHk9rZ10ibtZVoeozwQ6rW0gBmXdlqV_z6bEGKT4OIkDYRZrVTgHPvYx_Z3Lrb7Bl7AzDFAhsOYgBmEpgFiNwUz",
  "29p8pI-IfvLTDNPHxRvw78EMxBAYICIhffyS5GFK3zySBzhPwIzW8EKCPMS0OpO-kPwFJxl9y5Ics9oTN2RVgXtaKUlSn0S0eIIp14o-",
  "YO-RgKUBAv8hYiLfeD765rlp2ZJg08q4eKHdsKmwVyp0vaQ_VY3SIiOhRCFayu9w_LRAiMNVwljR2thqBlWa-e57z7xi7J1iJjK9kOge",
  "ixoovtQbxrcLzNmAlE0zCjLkyFEeBDXyaaW7JPe45XpIetRyukJ3q9KpVuU8chPML0t03mXZl2ECc-uKZpDut-533_stAMqoApSffsjD",
  "iTNMOPngMbRBV6U1WY939_6JVcHJNzfj4QSqwEnFq4YrYI6AVN-arMmafCVklsnYQoZk0TumpELLkRDto0tKZcKjZUItU8u8bpmCM2BX",
  "zsBnNxVyq5aaNxCRjP355QdZkfOIXZZqbZt3Peg3IB52Us8fjuc93J7pMdn3vcvFIZvetj1IPdojPbn6NSDwjLO67WYZUt8sq-2vlVZF",
  "5mMuqIUbmwZ0lpIuXJjpeqeR1qYmD2EeMPBgnqjM9lrmIKH-dkD90uTLZovbnE-B5uGIclxFlJ-SmA8oR0cFlGURIbJMU_zo5lkRUqYk",
  "ciPvTBGn0EExCGh043k1jpAssh9LiCPz6JIDkukcLdPRMjuR6UyPlml9tMwm4z_hPY5bikX0l_6p-xwXZmsbGhUHHZWQeqweTNGphEyp",
  "p6Y5NIfm0BztdwEXtmlY8oo1h-bQHJpDMcE8MWs-3zZAVEtLb0PJ9qXWa9rg1A3joOQuz32zY-legFkMOSXh82qa0A8pyZNN7dUNGPHi",
  "C7sLQ7_c4xVrusk8tWhz4L1-JcZuvPhhtb0RU4XTnJLbXoVpveu8l1Zo4XuOFSrk78VYuxTE7sbQHUniphtD6kkIxYsyqR8p5g8WNLSx",
  "R4YNlypKbbC9lpBYpZNBWF0HDwTeBb53-olAfgUqng5cJTk4Q9cFndIVK_S9Vcq4CUH4YhNH5fzlstB4CRBWBRD-avJn_PD01BYgnAog",
  "UAkQjhQgviYkj_ENPA0kysBUGM2GYLUvKU2oHPV22VohRn8X1vYuFpkXXqidnugWQKL9cu2yzTVfowVsdbrrRwM8xzTg-wbjBwOeG_sE",
  "m6FqYXszC9Wte6dDiibMs7DQ8tomYm0SCmbUrswoMv3Hv8RytRn9r80o0mZUm9H-YG4t8tBGVBvRDlptyY0oqowomf728GuYtzWicC9Z",
  "BaX_v2Uz0dF5Ebc5g6WYblAI_M2TkxDvpDfhXu7GODSIy_U_",
].join("");

/** La boucle d'exemple, décodée à la demande : un échec ne touche que le bouton, pas le chargement de la page. */
export const boucleExemple = () => decoder(LIEN);
