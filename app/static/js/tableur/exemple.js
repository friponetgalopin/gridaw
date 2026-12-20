// @ts-check
// La boucle d'exemple, faite dans gridaw par Eliott : c'est un lien de partage (ce qui suit « # » dans l'adresse),
// relu et validé comme n'importe quel lien. Pour la changer : coller ici le texte d'après « # » d'un autre lien.

import { decoder } from "./partage.js";

const LIEN = [
  "7VxLb-M2EP4rizkzgB6ULOvWboEt0EvRHA0dZIXdaFevipK3aKD_XlCWFdKOadKyY8XLU5DMjGbIIb95kMwLbCD0EDQkr0oIbdtCUMUU",
  "QtfZ_pFCiBFUKW0IhXD1AukThFDZgKAocwjht7rNKSBIyjYjbQ2hhWBTZm1OILQtC0HZbkjdEAibuiXs63Wcs09BUrf0GRDUZEPqNSAg",
  "yXMJEYIs_VowbS87UvgCSUwHA7KtcVX_ywZCH8EPCO0u6qJu-IaU3xP4t0bIBSxOokOQk3xdM17cod18OON8_JEm3_npcF-nI5DNRlk8",
  "EXHw_V_2LeMNg0fmhsE01JNtjly0WbZHniZ9S_KMLTcumZHlUde97kp33JWPRVwTfltinW2J4CmlTVnTtCwU9uhcfAaPzjycYsZtxn0X",
  "42YZAwcF0rTBFdKGV1DCIyj9leY8JHmXzRTm4p0ru96d4Ppp0oZs_H37HMcb4eT3uOHhxNbLcAZePVyBRyybUEM2ZEP-MGSW3ewgQ7Lp",
  "uX7I4QcdT0J0z5aU6rTP1imVNDqNzvnrFJIBf0wGfo2p0JV19LKBomzYj7_TrOn7JlVciF0Qadv2zbwB87BDk_QeMjF05yP7uORr-YTF",
  "yH5zyJa3685oJi43j64_I8N-VrLgEPuCq3rAelnmt7I9tLCQ7UWSD78z08zco0E2s2nI97AOGHiw_FAWER1ZNjtj35wA4Ic7Gpchv28P",
  "V_0kCVuCmMqlGFcUOX0rxj5yWrUYK8pf6oovKP2zCspBBEFbpJT2dSRXY1JKnuO26YtLWhZxkVyo9hSGKpYDRxN63nU-ltX4CwnRlwGE",
  "XPKOdMoaHXKdUkmj82o6veXZOp1r61TsU69cCzmWNBUyHIbDcBgOjRaIbyEs_7DhMByGw3CMrZFdWaNX5O0KIB2p6o02TMDb9xBYKLDQ",
  "Q3AwjHdm06l_A_36t395olkAixK7AlV9-rsuQkDjvMoG7uHqObsZn2SEFZ7LMv--XtaAgJZtvXXu-PRGfHHDHuE4CJ7Imq0ciwWnYnvn",
  "_vhbnP23J47qU5yxBj92z10hMi6UW2EnfM_LSU_B9y_FcU9znO6Npzmfy7o69lRJv4eh-VaHpoVm02HlLZHrI9dWbtRKCiPelhVbDMJe",
  "fPPNxOcsTaZfKOQBUPNy4bpulY9tVWtCbCFh7Eq97WMAzosFssr24Ppm1M_4ABDOCBDpOvh38fXbN1WA8EaAwANAeFKA-FKXbUU-2dNA",
  "YgBgXYC4Ze91oRRC5mKt2Iw9BWsHb5s0YW3yRr3phXABJBRR4Kanfb6FPAvZylniXAzHR04IXgPGnwx4PrkTYoZuhJ3L3JwR3W-6BnHA",
  "MgsHRx9t5-xlLUIYdccwiq30-b_SiU0YvSYGmDBqwugNIWwvkTdB1ARRE0RPW-3Igygeg2i5_CchP_JWNYjaB80qWxpEtwsdXxZxJ_yn",
  "hrMgcAIM7XU1FRti297Nvs7eiVH3Pw",
].join("");

/** La boucle d'exemple, décodée à la demande : un échec ne touche que le bouton, pas le chargement de la page. */
export const boucleExemple = () => decoder(LIEN);
