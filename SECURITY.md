# Sécurité — HLAR Live Recap

HLAR fonctionne 100 % en local : aucune connexion à un serveur, aucun code
téléchargé, aucune API. Les permissions sont limitées à Twitch, YouTube et
TikTok.

## Protections en place

- **Faux cadeaux impossibles depuis le chat** : un cadeau n'est compté que
  s'il vient d'un vrai bloc « cadeau » de la plateforme (image de cadeau
  TikTok, cheermote Twitch, notice d'abonnements offerts), jamais d'un texte
  tapé par un spectateur. Les montants sont plafonnés.
- **Anti-spam disque** : au plus un clip automatique par délai (réglage
  « cooldown ») et 200 clips maximum (les plus vieux sont supprimés).
- **Diagnostic anonyme** : les pseudos et messages sont masqués (`xxxx`)
  avant la copie, pour pouvoir le publier sur GitHub.
- **Textes du chat toujours échappés** avant affichage, et politique de
  sécurité (CSP) Manifest V3 par défaut : aucun script en ligne.
- **Messages internes vérifiés** : seulement ceux de HLAR, avec des tailles
  limites.
- **Chat YouTube** lu seulement quand il est ouvert sur youtube.com.

## Signaler un problème

Ouvre une issue sur GitHub (sans données personnelles) ou contacte le
mainteneur en privé pour une faille sérieuse.
