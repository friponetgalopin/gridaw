// @ts-check
// La boucle d'exemple, faite dans gridaw par Eliott : c'est un lien de partage (ce qui suit « # » dans l'adresse),
// relu et validé comme n'importe quel lien. Pour la changer : coller ici le texte d'après « # » d'un autre lien.

import { decoder } from "./partage.js";

const LIEN = [
  "7Vzdb6M4EP9XVvPsSjYYQni725P2pHs5XR8jHgj1bdkFzPGRPV3F_34yIRSniYND0tCsn6p2xh6Px_7NB56-wAZ8B0HF0pyDTwhGkIcl",
  "-La1_WMJPkWQx2XFSvBXLxA_gQ85AQQZT8GH34o6LQFBxOuE1QX4GMGGJ3XKwCcYI-D1hhUVA78qaiZmL8JUTAUF27BiDQhY9MwhQJDE",
  "XzMh5WVH8l8gCstOcLJdVN7-sgHfRfADfNIETdB0cyj5nQF_gyBl6boQrLRBO62sXqs_4uj7UCn7VSlPpRPPnpisSvuX_YUN1wWPYjO7",
  "paGWTAbkrE6SPfK00bckz3jlxiQzWnnQNK-30u5v5WMWFmx4LanOtUTwFJcVL8qYZyPu6FxsBo_WPIxi9DZ634XeIl4YQIEyarDxYVCi",
  "PSj9FadDSHIuGynMxTpXNr09wfTTRhuysfftYxynh5Pfw2oIJ0Qvwul49XAFHqlqQw3ZkA35w5BFdLODDMWld7BiQstREO2zRyplkrNl",
  "KkcamUbm_GVKwYDbBwO_hqVUW7X0ooGMV-LH33FStXWTPMzkKghSFWEPxg10CDtlFN9DJIbuXLOPS76WTYSPbC-H6njb9ox24nL7aLsz",
  "WtjPSpYMQi54qjusV0V-K-KgBUbECRQTvzPTzMyjQTa7acj3cA4EeIj4UOURLVU0O2PbnADghzvSy5Dft4Y7_ksSxdKwMU9cbHnI6Tcu",
  "5MjXqkWfUf5S5MOE0j0roeyGSJllWbLnsK7alLLkWZhFF8o4JQXlJOBoGD80mEtVmf1CQXRVsKAeeUcyVeUNtUzlSCPzajKd5dkyrWvL",
  "HFmdXtkYWVgZABkOw2E4DIdG4cPFiKonNhyGw3AYjr4gsktr9FK7XQKkMyo_UHzxhut78DDyMHrw3qjxzmw6Wa-nn_W2XSNaae9CTnsD",
  "BGWY5knH3b0dF0_bo4SJHHLJ0-_rZQEISl4XWzv1HTBy44vohbEQPLG1OARY-Jls-2j-eEvMfvOINbYjpk-njz1UH-HkFqNrWSfMOByn",
  "_Iy9_6pt0FtjNQd6az7zIj_WMaRfhNBstinjTLN-sHKWyHaRTUZXWhU5znAtK3EYpGt1sOnhcxJH018EDrFM83XguqhHf3cdm95RjCTd",
  "RxWnj2HxcJinSlLfvL8M2h3vAMLqASJee_8uvn77NhYgnB4gaAcQjhIgvhS8ztknMg0kOizVBYhbFk8Xo7zBXFYrV1NPwdqb5iRNWJt8",
  "UW_6olsCiZEocNPPdS5GDkZkdMA3l4XTIyX-V4fxpwCeT_YEn6HrYeeyN2d495ueQeqJyMKiwUe7OXtRi-RG7d6NUhw__8et0LjRa2KA",
  "caPGjd4QwvYCeeNEjRM1TvT0qi21E6W9E-XLfyL2I63HOlHyplhFlE50e9DpZRF3wr9aOAsCJ8DQXoFyZEFsW7vZl9kaMWj-Bw",
].join("");

/** La boucle d'exemple, décodée à la demande : un échec ne touche que le bouton, pas le chargement de la page. */
export const boucleExemple = () => decoder(LIEN);
