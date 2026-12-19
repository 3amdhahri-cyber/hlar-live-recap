# HLAR Live Recap — base pour les pages légales de hlar.de

Ce document décrit ce que fait **vraiment** l'extension, d'après son code (version **1.0.3**, `manifest.json`, qui contient aussi les corrections de sécurité de la v1.0.2). Chaque point donne le fichier qui le prouve. Ce n'est pas un texte juridique validé : ce qui est marqué **À CONFIRMER** doit être vérifié avant d'être présenté comme sûr.

- Site : https://hlar.de
- Contact : contact@hlar.de
- Âge minimum : 18 ans

Les textes prêts à coller sur le site (confidentialité FR/DE, modèle d'Impressum, cookies, droits d'auteur) sont dans `site/textes-site.md`.

---

## 1. Résumé en une phrase

L'extension lit la page du live ouverte dans le navigateur de l'utilisateur, garde un résumé et des clips **uniquement sur son ordinateur**, et **n'envoie rien** à aucun serveur.

Preuves :
- Aucun `fetch`, `XMLHttpRequest`, `WebSocket` ni `sendBeacon` dans `src/` (recherche faite sur tout le dossier).
- `src/background/service-worker.js` (ligne 3) : « Aucune requête réseau ».
- Les seules adresses web du code sont : le lien GitHub du projet (`src/popup/popup.html`, `src/pages/welcome.html`, `manifest.json`) et les pages d'envoi des plateformes ouvertes par le bouton Partager (`src/lib/share.js`, lignes 6-11).

---

## 2. Permissions du manifest et leur raison

Fichier : `manifest.json`, lignes 30-36.

| Permission | Pourquoi | Preuve dans le code |
|---|---|---|
| `storage` | Enregistrer les réglages et les résumés des lives dans `chrome.storage.local`. | `src/background/service-worker.js` (fonction `saveSession`), `src/pages/options.js` (fonction `save`) |
| `unlimitedStorage` | Les clips vidéo sont lourds : sans elle, le navigateur limiterait la place. Les clips vont dans IndexedDB, avec un maximum de 200 clips (les plus vieux sont effacés). | `src/lib/db.js` (`pruneClips`), `src/background/service-worker.js` (`MAX_CLIPS = 200`, ligne 11) |
| `notifications` | Alerte « Un moment fort vient d'arriver » quand l'utilisateur est sur un autre onglet (réglage activé par défaut, désactivable). | `src/background/service-worker.js` (`chrome.notifications.create`), `src/content/main.js` (`document.hidden && settings.notifyWhenAway`) |
| `https://www.twitch.tv/*` | Lire le chat et la vidéo des lives Twitch. | `src/content/adapters/twitch.js` |
| `https://www.youtube.com/*` | Lire le chat (y compris l'iframe `live_chat`) et la vidéo des lives YouTube. | `src/content/adapters/youtube.js`, `manifest.json` lignes 56-71 |
| `https://www.tiktok.com/*` | Lire le chat, les cadeaux et la vidéo des lives TikTok. | `src/content/adapters/tiktok.js` |

Autres éléments du manifest :
- **Raccourcis clavier** (`commands`, lignes 75-83) : Alt+Shift+H marque un moment, Alt+Shift+L ouvre la popup. Pas une permission.
- **Pas** de permission `tabs`, `history`, `cookies`, `webRequest`, `downloads`, `clipboardRead`, `<all_urls>`, ni d'accès à d'autres sites.

---

## 3. Sites où l'extension fonctionne

- Uniquement `https://www.twitch.tv/*`, `https://www.youtube.com/*` et `https://www.tiktok.com/*` (`manifest.json`, `content_scripts.matches`), plus l'iframe `https://www.youtube.com/live_chat*`.
- Chaque adaptateur vérifie aussi le domaine : `matchesHost()` dans `src/content/adapters/twitch.js` (ligne 43), `youtube.js` (ligne 15), `tiktok.js` (ligne 131).
- Le chat YouTube intégré sur un autre site n'est pas lu : l'iframe n'est lue que dans une page youtube.com (`src/content/main.js`, ligne 18, `ancestorOrigins`).
- Le script est chargé sur **toutes les pages** de ces 3 sites, pas seulement les lives. Il ne crée un résumé que quand des messages de chat arrivent (`src/content/main.js`, fonction `onMessage`).
- Pas de version mobile (`m.youtube.com`, applications mobiles) : seule l'adresse `www.` est couverte.

---

## 4. Données lues

Tout est lu dans la page affichée (le DOM), sans API.

| Donnée lue | Où | Preuve |
|---|---|---|
| Messages du chat : pseudo, texte, emotes (texte alternatif des images) | page du live | `src/content/chat-reader.js`, `src/content/adapters/*.js` (fonction `parse`), `src/content/adapters/common.js` (`genericParse`) |
| Cadeaux : pseudo du donateur, montant, nom du cadeau (seulement les vrais éléments de cadeau de la plateforme, jamais du texte tapé dans le chat) | page du live | `src/content/adapters/twitch.js` (images cheermote, notices d'abonnements), `youtube.js` (Super Chats, abonnements offerts), `tiktok.js` (cadeaux, bandeaux de cadeaux) |
| Nom de la chaîne (dans l'adresse) et titre du live | page du live | fonctions `channel()` et `title()` des adaptateurs |
| Image et son de la vidéo du live (lecteur `<video>`) | lecteur vidéo de la page | `src/content/recorder.js` (`captureStream` + `MediaRecorder`) |
| Vidéo importée par l'utilisateur depuis son ordinateur (éditeur) | fichier choisi par l'utilisateur | `src/pages/editor.js` (`#file-input`, ligne 655) |

Le texte des messages n'est gardé qu'en mémoire, quelques secondes, pour calculer les pics (`src/content/detector.js` : fenêtre `windowSec`, nettoyage après 3 minutes). Il n'est **pas** enregistré tel quel.

---

## 5. Données enregistrées, et où

Tout est enregistré **dans le navigateur de l'utilisateur**, dans l'espace réservé à l'extension.

### `chrome.storage.local`
- `settings` : réglages (sensibilité, mots-clés perso, seuils, options de clips et d'alertes). `src/lib/defaults.js`, `src/pages/options.js`.
- `session:<id>` : un résumé par live (`src/content/main.js`, fonction `newSession`) avec :
  - plateforme, **nom de la chaîne**, titre, **adresse de la page** (`url: location.href`, ligne 69), heures de début et de fin, nombre de messages ;
  - moments forts : heure, raison (ex. « Réactions : OMG, GG », « Gros cadeau : 1 000 Bits par <pseudo> »), **pseudo** lié au moment s'il y en a un (ligne 171), et une **miniature JPEG de la vidéo** (ligne 173) ;
  - cadeaux : **pseudo du donateur**, montant, unité (lignes 200-202), et le classement des donateurs (`donors`) ;
  - courbe d'ambiance (nombre de messages par tranche de 10 s).
- `sessionIndex` : la liste des lives (500 au maximum, 5 Mo maximum par résumé). `src/background/service-worker.js` (lignes 14 et 36).

### IndexedDB (base `hlar-live-recap`)
- Magasin `clips` : les **clips vidéo avec le son** (format WebM), la miniature, le nom de la chaîne, le titre et la raison du moment. `src/lib/db.js`, `src/background/service-worker.js` (`putClip`), `src/content/main.js` (`onClipReady`).
- Magasin `exports` : créé mais **jamais utilisé** dans la version actuelle (`putExport` n'est appelé nulle part).

### Sur le disque de l'utilisateur (seulement s'il clique)
- Vidéo exportée (MP4 ou WebM), carte résumé PNG, fichier JSON d'export : enregistrés par le navigateur comme un téléchargement normal (`src/lib/share.js` fonction `download`, `src/pages/options.js` `#export-json`).

Limites : 200 clips au maximum (les plus vieux sont effacés), 300 Mo par clip, un clip automatique au maximum par délai « cooldown » (30 s par défaut). `src/background/service-worker.js` (lignes 11-13), `src/content/main.js` (`lastAutoClipAt`).

---

## 6. Données envoyées, et à qui

- **Rien n'est envoyé** à HLAR ni à un serveur : il n'y a pas de serveur HLAR (voir point 1).
- Seuls échanges, tous **à l'intérieur du navigateur** : messages entre la page du live, le service worker et les pages de l'extension (`chrome.runtime.sendMessage`, `chrome.runtime.connect` dans `src/content/main.js` et `src/background/service-worker.js`).
- **Partage** (action volontaire de l'utilisateur) : la vidéo est téléchargée sur son ordinateur, la légende est copiée dans le presse-papiers, puis la page d'envoi de TikTok, YouTube, Instagram ou X s'ouvre (`src/lib/share.js`, `shareTo`). C'est **l'utilisateur** qui publie. Le menu « Partager » du système peut aussi être proposé (`nativeShare`).
- **Diagnostic** (lien en bas de la popup, action volontaire) : copie dans le presse-papiers la structure du chat pour signaler un bug sur GitHub (`src/popup/popup.js` ligne 140, `src/content/chat-reader.js` fonction `diagnostic`). Les textes sont **masqués** (lettres → « x », chiffres → « 0 ») : aucun pseudo ni message de spectateur n'est copié (`src/content/chat-reader.js`, fonctions `mask` et `cleanHtml`). Le diagnostic contient l'adresse de la page sans les paramètres (`location.origin + location.pathname`).

---

## 7. Commentaires et pseudos des spectateurs

- L'extension **lit** les pseudos et les messages des spectateurs affichés dans le chat (point 4).
- Elle **enregistre** localement les pseudos des donateurs et le pseudo lié à certains moments (point 5), mais pas le texte des messages.
- **Par défaut, aucun pseudo de spectateur ne sort de l'ordinateur** quand l'utilisateur partage :
  - la **carte résumé** (PNG 1080 × 1350) affiche « Donateur 1, 2, 3 » au lieu des pseudos, et retire « par <pseudo> » des raisons (`src/lib/summary-card.js`, fonction `showPseudos`, ligne 228) ;
  - la **légende** partagée retire « par <pseudo> » (`src/lib/share.js`, `buildCaption` ; `src/lib/defaults.js`, `hlarStripPseudo`) ;
  - le **diagnostic** masque tous les textes (point 6).
- L'utilisateur peut choisir de montrer les pseudos : Réglages → Vie privée → « Montrer les pseudos des spectateurs… » (réglage `sharePseudos`, désactivé par défaut, `src/lib/defaults.js`, `src/pages/options.html`). Le texte sous la case lui demande d'avoir l'accord des personnes.
- Le **nom de la chaîne** (du streamer) reste dans la légende sous forme de hashtag (`src/lib/share.js`, `buildCaption`).
- Dans l'extension elle-même (popup, page Résumés), les pseudos restent visibles : ces pages ne sont vues que par l'utilisateur sur son ordinateur.
- **À CONFIRMER** (juriste) : en Europe (RGPD), un pseudo peut être une donnée personnelle. Le traitement reste chez l'utilisateur (usage personnel) et rien n'est envoyé à HLAR.

---

## 8. Audio et vidéo enregistrés

- L'extension enregistre **l'image et le son** du lecteur vidéo du live, en segments de 10 secondes, et garde environ 30 secondes autour de chaque moment fort (`src/content/recorder.js` : `SEGMENT_MS = 10000`, `clipBeforeSec: 20`, `clipAfterSec: 10` dans `src/lib/defaults.js`).
- L'enregistrement démarre **tout seul** sur un live avec vidéo quand « Clip automatique » est activé, ce qui est le cas **par défaut** (`autoClip: true` dans `src/lib/defaults.js` ; `ensureRecorder` dans `src/content/main.js`). Un badge « HLAR · CLIP » s'affiche sur la vidéo pendant un clip (`src/content/overlay.js`, `recBadge`).
- Les segments récents sont gardés **en mémoire** ; seul le clip d'un moment fort est enregistré dans IndexedDB.
- Pas de clip si la vidéo est protégée (DRM), en pause ou si l'onglet est fermé (`src/content/recorder.js`, message « Vidéo protégée »).
- Le **micro et la caméra** de l'utilisateur ne sont **jamais** utilisés (aucun `getUserMedia` dans le code).
- Les vidéos exportées portent toujours le bandeau « HLAR » en haut (`src/pages/editor.js`, lignes 157-206).

---

## 9. Droits d'auteur du live

- Les clips contiennent l'image et le son **d'un streamer et de son live**, qui n'appartiennent pas à l'utilisateur. Le live peut aussi contenir de la musique, un jeu vidéo, ou le visage d'autres personnes.
- L'extension facilite la publication de ces clips sur TikTok, YouTube, Instagram et X (point 6).
- **À CONFIRMER** (juriste) : texte à mettre sur le site, par exemple « Les clips sont pour un usage personnel. Avant de publier un clip, demande l'accord du streamer et respecte les règles de la plateforme. HLAR ne publie rien à ta place. »
- **À CONFIRMER** : les conditions d'utilisation de Twitch, YouTube et TikTok sur l'enregistrement d'un live et la lecture automatique de la page.
- **À CONFIRMER** : l'extension dessine les logos Twitch, YouTube, TikTok, Instagram et X (`src/ui/icons.js`, à partir de la ligne 179). Ce sont des marques de ces sociétés : vérifier si leur usage sur le site est permis.

---

## 10. Suppression des données

| Comment | Ce qui est effacé | Preuve |
|---|---|---|
| Réglages → « Tout effacer » (double clic de confirmation) | tous les résumés, l'index et tous les clips | `src/pages/options.js` (`#wipe`), `src/lib/db.js` (`clearAll`) |
| Page Résumés → « Supprimer ce résumé » | ce résumé et ses clips | `src/pages/recap.js`, lignes 179-186 |
| Page Clips → icône corbeille | ce clip | `src/pages/recap.js`, ligne 227 |
| Désinstaller l'extension | tout (le navigateur supprime l'espace de stockage de l'extension) | comportement du navigateur, pas dans le code |

- « Tout effacer » **garde les réglages** (`settings`).
- Les fichiers déjà téléchargés (vidéos, cartes, JSON) restent sur l'ordinateur : l'utilisateur les supprime lui-même.
- Export des résumés en JSON (sans les miniatures) : Réglages → export (`src/pages/options.js`, `#export-json`).

---

## 11. Services externes

- **Aucun** service externe : pas d'analytics, pas de traqueur, pas de police web en ligne (les polices sont dans `assets/fonts/`), pas de CDN, pas de compte.
- Seuls liens sortants : GitHub (lien du projet) et les pages d'envoi des plateformes, ouverts par un clic de l'utilisateur.

---

## 12. Publicité

- **Aucune publicité** dans l'extension (rien dans le code).
- Le site hlar.de : s'il affiche de la publicité (Google AdSense), il lui faut un bandeau de consentement aux cookies **avant** tout cookie publicitaire (en Allemagne : § 25 TDDDG) et une politique de confidentialité **du site**. Texte de base dans `site/textes-site.md`. **À CONFIRMER** : la pub est-elle déjà en ligne sur hlar.de ?

---

## 13. Achats

- **Aucun achat**, aucun abonnement, aucune fonction payante dans le code. L'extension est gratuite.
- Les « cadeaux » (pièces, Bits, Super Chats) sont seulement **lus** sur la page ; l'extension n'achète et n'envoie rien.

---

## 14. Âge conseillé

- **18 ans et plus** (décision du responsable du projet).
- Raison : l'extension enregistre et permet de partager des extraits de lives (contenu de tiers, droits d'auteur, cadeaux payants des plateformes).
- Le code ne contrôle pas l'âge : l'âge est indiqué sur le site et dans la fiche de l'extension.

---

## 15. Licences

| Élément | Licence | Fichier |
|---|---|---|
| Code de HLAR Live Recap | MIT | `LICENSE` |
| Police Inter et Inter Display (`assets/fonts/*.woff2`) | SIL Open Font License 1.1 | `assets/fonts/OFL.txt` |
| Bibliothèques JavaScript | **aucune** : pas de dépendance dans `package.json`, tout le code est dans `src/` | `package.json` |
| Playwright (seulement pour générer les icônes, pas dans l'extension) | Apache 2.0 | `tools/build-icons.mjs` |
| Emojis des stickers | polices emoji du système de l'utilisateur, non fournies | `src/pages/editor.js` (liste `EMOJIS`) |

---

## 16. Ce qui reste à faire

- **Impressum** (obligatoire pour un site en `.de`, § 5 DDG) : il faut un nom et une adresse postale où l'on peut te joindre, plus l'e-mail contact@hlar.de. Modèle avec des cases à remplir dans `site/textes-site.md`. Ton nom et ton adresse vont **uniquement sur le site**, jamais dans ce dépôt public.
- Validation par un juriste des points marqués À CONFIRMER (droits d'auteur, conditions des plateformes, logos des marques).
- Autres navigateurs Chromium (Opera, Vivaldi) : pas testés.
- Interface de l'extension en allemand et en anglais : pas encore traduite (tout est en français).
