import { icon, icons } from '../ui/icons.js';
import { $, $$, enableTilt, drawMood } from '../ui/common.js';

$('#hero-logo').innerHTML = icons.logo();
$('#p-twitch').innerHTML = icon('twitch', 64);
$('#p-youtube').innerHTML = icon('youtube', 64);
$('#p-tiktok').innerHTML = icon('tiktok', 64);
$('#b-flame').innerHTML = icon('flame', 30);
$('#mp-logo').innerHTML = icons.logo();
$('#mp-gear').innerHTML = icons.gear();
$('#mp-flame').innerHTML = icon('flame', 44);
$('#mp-gift').innerHTML = icon('gift', 44);
$('#mp-trophy').innerHTML = icon('trophy', 22);
$('#mp-sc').innerHTML = icon('scissors', 18);

$$('[data-i]').forEach((el) => {
  const name = el.dataset.i;
  const size = Number(el.dataset.s) || 44;
  el.outerHTML = name === 'logo' ? `<span class="ico" style="width:${size}px;height:${size}px">${icons.logo()}</span>` : icon(name, size);
});

function wave(seed, peakAt) {
  const pts = [];
  for (let i = 0; i < 60; i++) {
    let v = 3 + Math.abs(Math.sin(i * 0.9 + seed)) * 3 + Math.abs(Math.sin(i * 2.3 + seed * 2)) * 2;
    v += Math.max(0, 14 - Math.abs(i - peakAt) * 3.2);
    pts.push([i, v]);
  }
  return pts;
}
$$('canvas[data-wave]').forEach((c) => {
  const id = c.dataset.wave;
  drawMood(c, id === '1' ? wave(1, 40) : wave(4, 32).map(([i, v]) => [i, 2 + Math.sin(i / 4) * 2 + v * 0.6]), { lineWidth: 2.5 });
});

enableTilt(document, 6);
