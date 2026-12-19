// HLAR Live Recap — partage en un clic, SANS API de plateforme.
// 1) on enregistre le fichier sur l'ordinateur,
// 2) on copie la légende + hashtags dans le presse-papiers,
// 3) on ouvre la page d'envoi de la plateforme (l'utilisateur colle et publie).

export const UPLOAD_PAGES = {
  tiktok: { label: 'TikTok', url: 'https://www.tiktok.com/upload' },
  youtube: { label: 'YouTube', url: 'https://www.youtube.com/upload' },
  instagram: { label: 'Instagram', url: 'https://www.instagram.com/' },
  x: { label: 'X (Twitter)', url: 'https://x.com/compose/post' }
};

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function buildCaption({ channel, platform, reason, extra, showPseudos }) {
  // Par défaut, pas de pseudo de spectateur dans la légende publiée
  if (!showPseudos && globalThis.hlarStripPseudo) reason = globalThis.hlarStripPseudo(reason);
  const plat = (globalThis.HLAR_PLATFORM_LABEL || {})[platform] || '';
  const tags = ['#HLAR', '#HLARLiveRecap', '#live', '#clip'];
  if (plat) tags.push('#' + plat.replace(/\s/g, ''));
  if (channel) tags.push('#' + String(channel).replace(/[^\p{L}\p{N}_]/gu, ''));
  const head = reason ? `🔥 ${reason}` : '🔥 Le meilleur moment du live';
  return `${head}${channel ? ` — ${channel}` : ''}${extra ? '\n' + extra : ''}\n\n${tags.join(' ')}`;
}

// Partage natif (menu "Partager" du système) quand il existe.
export async function nativeShare(file, text) {
  if (!navigator.canShare || !navigator.share) return false;
  const data = { files: [file], text, title: 'HLAR Live Recap' };
  if (!navigator.canShare(data)) return false;
  try {
    await navigator.share(data);
    return true;
  } catch (e) {
    return e && e.name === 'AbortError'; // annulé par l'utilisateur = géré
  }
}

export async function shareTo(platform, blob, filename, caption) {
  download(blob, filename);
  await copyText(caption);
  const page = UPLOAD_PAGES[platform];
  if (!page) return;
  if (globalThis.chrome && chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url: page.url });
  else window.open(page.url, '_blank', 'noopener');
}
