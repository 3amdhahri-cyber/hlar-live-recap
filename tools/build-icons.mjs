// Génère les icônes PNG de l'extension à partir du logo SVG (src/ui/icons.js).
// Usage : node tools/build-icons.mjs   (nécessite Playwright + Chromium)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { icons } from '../src/ui/icons.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">
    <div style="width:${size}px;height:${size}px">${icons.logo().replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body></html>`);
  await page.screenshot({ path: path.join(root, 'icons', `icon${size}.png`), omitBackground: true });
}
await browser.close();
console.log('icônes générées');
