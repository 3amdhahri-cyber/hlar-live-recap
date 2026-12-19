<div align="center">

<img src="icons/icon128.png" width="110" alt="Logo HLAR Live Recap">

# HLAR Live Recap

### Ne rate plus jamais le meilleur moment d'un live.

Extension de navigateur **gratuite et open source** pour les spectateurs de lives **Twitch**, **YouTube Live** et **TikTok Live**.
Elle repère les moments forts, les gros cadeaux, enregistre les clips et te prépare un résumé à partager.

**100 % local** · aucune API · aucun compte · aucune donnée envoyée

[Installer](#-installation) · [Fonctionnalités](#-fonctionnalités) · [Vie privée](#-vie-privée) · [Contribuer](#-contribuer)

<img src="docs/screenshots/accueil.jpg" alt="Aperçu de HLAR Live Recap" width="900">

</div>

---

## ✨ Fonctionnalités

| | Fonction | Ce que ça fait |
|---|---|---|
| 🔥 | **Détection des moments forts** | Analyse le débit du chat (pic ×3 par rapport à la moyenne récente), les mots de réaction (LOL, OMG, GG, MDR, clip…) et le spam d'emotes. Le moment est daté 20 s avant le pic pour ne rien rater. |
| ⌨️ | **Raccourci clavier** | <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> marque un moment à la main et lance un clip. |
| 🎁 | **Gros cadeaux** | Pièces TikTok, Bits et abonnements offerts Twitch, Super Chats et abonnements offerts YouTube. Tu choisis le seuil par plateforme. |
| 🎬 | **Clip automatique** | Enregistre ~30 s autour de chaque moment fort, directement depuis le lecteur vidéo. |
| 📈 | **Graphique d'ambiance** | L'énergie du chat en temps réel, avec les moments forts marqués. |
| 🏆 | **Classement des donateurs** | Le top des cadeaux du live, mis à jour en direct. |
| 🔍 | **Mots-clés perso** | Ajoute tes mots (#giveaway, nom d'un jeu…) : dès qu'ils apparaissent dans le chat, le moment est sauvegardé. |
| 🔔 | **Alerte quand tu es absent** | Une notification si un gros moment arrive pendant que tu es sur un autre onglet. |
| 📄 | **Résumé du live** | Top 5 moments, plus gros cadeau, pic d'ambiance, classement… et une carte image 1080×1350 prête à poster. |
| ✂️ | **Éditeur vidéo intégré** | Couper, texte, emojis/stickers, zoom, ralenti, filtres, thèmes, format 9:16 ou 16:9, export **MP4** ou **WebM**. Chaque vidéo porte le bandeau **HLAR** en haut. |
| 📤 | **Partage en un clic** | TikTok, YouTube, Instagram, X : la vidéo est enregistrée, la légende + hashtags copiés, et la page d'envoi s'ouvre. Il ne reste qu'à coller et publier. |

<table>
<tr>
<td align="center"><img src="docs/screenshots/popup.png" width="260" alt="Popup"><br><sub>La popup pendant un live</sub></td>
<td align="center"><img src="docs/screenshots/editeur.jpg" width="430" alt="Éditeur vidéo"><br><sub>L'éditeur vidéo</sub></td>
<td align="center"><img src="docs/screenshots/export-9x16.jpg" width="170" alt="Vidéo exportée"><br><sub>Export 9:16 avec bandeau HLAR</sub></td>
</tr>
</table>

<div align="center"><img src="docs/screenshots/resume.jpg" width="760" alt="Résumé du live"><br><sub>Le résumé d'un live</sub></div>

## 🚀 Installation

L'extension n'est pas encore sur le Chrome Web Store. Installation en 1 minute :

1. Télécharge le projet : bouton vert **Code → Download ZIP**, puis décompresse-le (ou `git clone https://github.com/3amdhahri-cyber/hlar-live-recap.git`).
2. Ouvre `chrome://extensions` (ou `edge://extensions`, `brave://extensions`).
3. Active le **Mode développeur** (en haut à droite).
4. Clique sur **Charger l'extension non empaquetée** et choisis le dossier `hlar-live-recap`.
5. Épingle l'icône **HLAR** dans la barre d'outils, puis ouvre un live. C'est tout !

> Navigateurs : Chrome, Edge, Brave (et tout navigateur basé sur Chromium 116+). Firefox arrive bientôt.

## 🎮 Utilisation

- **Ouvre un live** Twitch, YouTube ou TikTok : HLAR commence à lire le chat tout seul.
- Quand le chat s'emballe, une bulle **« Moment fort détecté ! »** apparaît sur la vidéo et un clip est enregistré.
- Clique sur l'icône HLAR pour voir le dernier moment fort, le plus gros cadeau et le top donateurs.
- **Créer un clip** (ou <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd>) marque l'instant présent.
- **Résumé du live** ouvre le récap complet et la carte à partager.
- **Éditeur** : choisis un clip, ajoute ton texte et tes stickers, exporte, partage.
- **Réglages** (⚙️) : mots-clés, sensibilité, seuils des cadeaux, clips, alertes.

## 🔒 Vie privée

- **Aucune API** de plateforme, **aucun serveur**, **aucun compte**, **aucun traqueur**.
- L'extension lit uniquement la page du live ouverte dans **ton** navigateur.
- Les résumés sont stockés dans `chrome.storage`, les clips dans IndexedDB : **tout reste sur ton ordinateur**.
- Tu peux tout exporter ou tout effacer depuis les réglages.
- Par défaut, la carte résumé et la légende partagée ne montrent **aucun pseudo de spectateur** (« Donateur 1, 2, 3 »). Tu peux changer ça dans les réglages.
- Réservé aux **18 ans et plus**. Site : [hlar.de](https://hlar.de) · contact : contact@hlar.de
- Permissions demandées : `storage` / `unlimitedStorage` (sauvegarde locale), `notifications` (alerte quand tu es absent), et l'accès aux pages `twitch.tv`, `youtube.com`, `tiktok.com`.

## ⚠️ Limites connues (V1)

Honnêteté d'abord :

- **Les sites changent leur code.** HLAR lit la page (pas d'API). Si les sélecteurs connus ne marchent plus, HLAR repère tout seul la liste du chat (quelle que soit la langue). Si le chat n'est toujours pas lu, clique sur **Diagnostic** en bas de la popup et colle le texte copié dans une [issue GitHub](https://github.com/3amdhahri-cyber/hlar-live-recap/issues) : on corrige le fichier de la plateforme (`src/content/adapters/`).
- **TikTok** : la valeur en pièces vient d'une table des cadeaux connus (`src/lib/defaults.js`). Un cadeau inconnu compte pour 1 pièce × quantité.
- **Clips** : enregistrés depuis le lecteur pendant que le live tourne. Si la vidéo est en pause, protégée (DRM) ou que l'onglet est fermé, pas de clip. Le son du clip suit le son du lecteur.
- **Export MP4** : dépend du navigateur (Chrome/Edge récents). Sinon l'export se fait en WebM automatiquement. Garde l'onglet de l'éditeur ouvert pendant l'export (il se fait en temps réel).
- **Partage** : sans API, on ne peut pas publier à ta place. HLAR prépare tout (fichier + légende) et ouvre la bonne page.

## 🧩 Structure du projet

```
manifest.json                 Manifest V3
src/content/adapters/         Un fichier par plateforme (sélecteurs du chat)
src/content/chat-reader.js    Lecture du chat robuste (repérage auto + diagnostic)
src/content/detector.js       Détection des moments forts (logique pure, testée)
src/content/recorder.js       Enregistrement local des clips (MediaRecorder)
src/content/overlay.js        Bulle « Moment fort détecté ! »
src/content/main.js           Session du live, gros cadeaux, ambiance, clips
src/background/               Service worker : sauvegarde, raccourci, notifications
src/popup/                    La popup
src/pages/                    Résumés, clips, éditeur, réglages, accueil
src/ui/                       Thème néon 3D et icônes
tests/                        Tests de la détection (node tests/detector.test.js)
```

## 🤝 Contribuer

Les contributions sont les bienvenues ! Le plus utile : **mettre à jour les sélecteurs** quand une plateforme change son site (`src/content/adapters/`), compléter la **table des cadeaux TikTok**, ou proposer une traduction.

```bash
node tests/detector.test.js   # tests de la détection
```

## ⭐ Soutenir le projet

Si HLAR t'a fait garder un moment incroyable :

- laisse une **étoile ⭐** sur ce dépôt,
- partage tes clips avec **#HLAR**,
- parles-en à tes streamers préférés.

## 📜 Licence

[MIT](LICENSE) — libre d'utilisation, de modification et de partage.
Police Inter sous licence SIL OFL 1.1 (`assets/fonts/OFL.txt`).

<div align="center"><sub>Fait avec ❤️ par <b>HLAR</b>.</sub></div>
